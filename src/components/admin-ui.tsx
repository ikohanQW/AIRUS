import Link from "next/link";

export function AdminHead({ title, description, href, label }: { title: string; description?: string; href?: string; label?: string }) {
  return <header className="admin-head"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {href && label && <Link className="button" href={href}>{label}</Link>}
  </header>;
}

export function AdminFeedback({ error, saved }: { error?: string; saved?: string }) {
  return <>{error && <p className="form-error" role="alert">{error}</p>}{saved && <p className="form-notice" role="status">{saved}</p>}</>;
}

export function authMessage(code?: string) {
  return code ? ({
    credentials:"Проверьте электронную почту и пароль.", limit:"Слишком много попыток. Попробуйте позже.",
    token:"Ссылка недействительна или срок её действия истёк.", password:"Пароли должны совпадать и содержать от 14 до 128 символов.",
  } as Record<string,string>)[code] : undefined;
}

export function PasswordInputs() {
  return <>
    <label>Новый пароль<input type="password" name="password" autoComplete="new-password" minLength={14} maxLength={128} required /></label>
    <label>Повторите пароль<input type="password" name="repeat" autoComplete="new-password" minLength={14} maxLength={128} required /></label>
  </>;
}
