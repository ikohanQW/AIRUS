import Link from "next/link";
import { finishPasswordReset, requestPasswordReset } from "@/server/auth-actions";
import { AdminFeedback, authMessage, PasswordInputs } from "@/components/admin-ui";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string; error?: string; sent?: string }> }) {
  const { token, error, sent } = await searchParams;
  return <main className="auth-page"><div className="admin-panel auth-panel">
    <h1>{token ? "Новый пароль" : "Восстановление доступа"}</h1>
    <AdminFeedback error={authMessage(error)} saved={sent ? "Если для аккаунта доступно восстановление по почте, на указанный адрес отправлена ссылка." : undefined} />
    {token ? <form action={finishPasswordReset} className="admin-form"><input type="hidden" name="token" value={token} /><PasswordInputs /><button className="button">Установить пароль</button></form>
      : <form action={requestPasswordReset} className="admin-form"><label>Электронная почта<input name="email" type="email" autoComplete="email" required maxLength={200} /></label><button className="button">Запросить ссылку</button></form>}
    <Link className="text-link" href="/admin/login">Вернуться ко входу</Link>
  </div></main>;
}
