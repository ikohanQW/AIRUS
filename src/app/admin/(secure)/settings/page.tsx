import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { settingsSections } from "@/config/settings-fields";
import { requireUser } from "@/server/auth";
import { saveSettings } from "@/server/settings-actions";
import { siteSettings } from "@/server/settings";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function SettingsPage({searchParams}:{searchParams:Promise<{error?:string;saved?:string}>}) {
  await requireUser("settings");
  const [settings,query] = await Promise.all([siteSettings(),searchParams]);
  const errors:Record<string,string> = {
    invalid:"Проверьте реквизиты, ссылки и идентификаторы.",contrast:"Выберите более тёмные оттенки для контраста с белым текстом.",
    media:"Выберите публичные файлы нужного формата из медиатеки.",approval:"Опубликуйте оба юридических документа и укажите версию согласия.",
    failed:"Изменения не сохранены. Повторите попытку.",
  };
  return <><AdminHead title="Настройки сайта" />
    <AdminFeedback error={errors[query.error || ""]} saved={query.saved ? "Изменения сохранены." : undefined} />
    <form className="admin-form" action={saveSettings}>
      {settingsSections.map(({title,fields})=><section className="admin-panel" key={title}>
        <h2>{title}</h2><div className="admin-fields">{fields.map((field)=>{
          const [key,label,kind] = field.length===3 ? field : [field[0],field[1],undefined];
          const value = settings[key];
          if (kind==="check") return <label className="consent" key={key}><input name={key} type="checkbox" defaultChecked={value===true}/>{label}</label>;
          if (kind==="links") return <label className="form-wide" key={key}>{label}<textarea name={key} rows={5} defaultValue={Array.isArray(value)?value.map((item)=>item.label+" | "+item.href).join("\n"):""} /><small>Одна ссылка на строку. Формат «Название | /адрес».</small></label>;
          return <label key={key}>{label}<input type={kind || "text"} name={key} defaultValue={String(value)} min={kind==="number"?0:undefined} max={kind==="number"?3650:undefined}/></label>;
        })}</div>
        {title==="Уведомления и аналитика" && <p className="field-note">Почтовые настройки и ключи Telegram хранятся на сервере. Аналитика загружается после согласия посетителя.</p>}
      </section>)}
      <SubmitButton>Сохранить настройки</SubmitButton>
    </form>
  </>;
}
