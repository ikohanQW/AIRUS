"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { categoryNames, detailFields, submitLabels, utmKeys, variantsCategories, type Variant } from "@/config/lead-fields";

type Props = {
  id: string;
  title?: string;
  variant: Variant;
  version: string;
  source: string;
  selection?: { slug: string; title: string }[];
  selected?: string;
};

export function LeadForm({ id, title, variant, version, source, selection = [], selected }: Props) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [number, setNumber] = useState<number>();
  const submissionId = useRef("");
  const running = useRef(false);
  const categories = variantsCategories[variant];
  const tentList = variant === "tents" && source === "/services/tents";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || !version) return;
    running.current = true;
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) || "").trim();
    submissionId.current ||= crypto.randomUUID();
    try {
      const utm = Object.fromEntries(utmKeys.map((key) => [key, new URL(location.href).searchParams.get(key) || sessionStorage.getItem("airus:" + key) || ""])
        .filter(([, value]) => value).map(([key, value]) => [key, value.slice(0, 180)]));
      const details = Object.fromEntries(detailFields[variant].map(({ name }) => [name, value(name)]));
      if (variant === "tents" && selection.length) details.tent = value("tent");
      if (variant === "grain" && selection.length) details.grain = value("grain");
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId: submissionId.current, source, variant, details, utm,
          category: categories.length === 1 ? categories[0] : value("category"),
          name: value("name"), organization: value("organization"), phone: value("phone"), email: value("email"),
          message: value("message"), consent: form.has("consent"), consentVersion: version, honeypot: value("nickname"),
        }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.number !== "number") throw new Error(result.error || "Не удалось отправить заявку.");
      setNumber(result.number);
      window.dispatchEvent(new CustomEvent("airus:conversion", { detail: variant }));
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Не удалось отправить заявку.");
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  return <section className="contact-block" id={id} aria-labelledby={id + "-title"}>
    <div className="wrap contact-grid">
      <div className="contact-lead">
        <span className="section-rule" aria-hidden="true" />
        <h2 id={id + "-title"}>{title || "Связаться с нами"}</h2>
        <p>{tentList ? "Выберите палатку из списка и оставьте контакт для связи." : variant === "tents" ? "Укажите детали аренды. Наличие конструкции подтвердит сотрудник компании." : "Расскажите о задаче и оставьте удобный способ связи."}</p>
      </div>
      <div className="form-panel">
        {number ? <div className="success-panel" role="status"><CheckCircle2 size={32} /><h3>Заявка №{number} принята</h3><p>Данные сохранены. Сотрудник компании сможет связаться с вами по указанным контактам.</p></div> :
          tentList && !selection.length ? <p className="form-notice">Палатки пока не добавлены.</p> : <form onSubmit={submit}>
            {tentList && <fieldset className="tent-options" disabled={pending}>
              <legend>Виды палаток</legend>
              {selection.map(({slug,title})=><label key={slug}>
                <input type="radio" name="tent" value={slug} defaultChecked={selected===slug} required /> {title}
              </label>)}
            </fieldset>}
            {!version && <p className="form-notice" role="status">Приём заявок станет доступен после публикации документов об обработке данных.</p>}
            <fieldset disabled={pending} aria-label="Поля заявки" className="form-fields">
              <label>Имя <span aria-hidden="true">*</span><input name="name" autoComplete="name" placeholder="Ваше имя" minLength={2} maxLength={120} required /></label>
              {!tentList && <label>Организация<input name="organization" autoComplete="organization" placeholder="Название организации" maxLength={200} /></label>}
              <label>Телефон<input type="tel" name="phone" autoComplete="tel" placeholder="+7 (___) ___-__-__" maxLength={35} /></label>
              <label>Электронная почта<input type="email" name="email" autoComplete="email" placeholder="name@example.ru" maxLength={200} /></label>
              <p className="field-note form-wide">Укажите телефон или электронную почту.</p>
              {categories.length > 1 && <label className="form-wide">{variant === "grain" ? "Тип обращения" : "Направление"}
                <select name="category" defaultValue={variant === "grain" ? "" : "GENERAL"} required>
                  {variant === "grain" && <option value="" disabled>Выберите тип обращения</option>}
                  {categories.map((category) => <option value={category} key={category}>{categoryNames[category]}</option>)}
                </select>
              </label>}
              {!tentList && !!selection.length && <label className="form-wide">{variant === "tents" ? "Выбранная конструкция" : "Позиция каталога"}
                <select name={variant === "tents" ? "tent" : "grain"} defaultValue={selected || ""}>
                  <option value="">Не выбрана</option>
                  {selection.map(({ slug,title }) => <option value={slug} key={slug}>{title}</option>)}
                </select>
              </label>}
              {!tentList && detailFields[variant].map((field) => <label key={field.name}>{field.label}
                {field.kind === "choice" ? <select name={field.name}><option value="">Уточню позднее</option><option>Да</option><option>Нет</option></select>
                  : <input name={field.name} type={field.kind || "text"} step={field.step || undefined} max={field.max} min={field.kind === "number" ? (field.name === "budget" ? 0 : field.step || 1) : undefined} maxLength={500} />}
              </label>)}
              <label className="form-wide">{variant === "general" || variant === "tents" ? "Комментарий" : "Дополнительная информация"}<textarea name="message" rows={3} maxLength={5000} placeholder="Расскажите о вашей задаче" /></label>
              <div className="honey" aria-hidden="true"><label>Оставьте пустым<input name="nickname" autoComplete="off" tabIndex={-1} /></label></div>
              <label className="consent form-wide"><input type="checkbox" name="consent" required /><span>Я принимаю <Link href="/personal-data">условия обработки персональных данных</Link> и знаком с <Link href="/privacy">политикой конфиденциальности</Link>.</span></label>
              <div className="form-wide"><button className="button" type="submit" disabled={!version || pending}>{pending ? "Сохраняем заявку…" : submitLabels[variant]}</button></div>
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
          </form>}
      </div>
    </div>
  </section>;
}
