import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { login } from "@/server/auth-actions";
import { AdminFeedback, authMessage } from "@/components/admin-ui";
import { Brand } from "@/components/public-shell";
import { siteSettings } from "@/server/settings";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; updated?: string }> }) {
  if (await currentUser()) redirect("/admin");
  const query = await searchParams;
  return <main className="auth-page"><div className="admin-panel auth-panel">
    <Brand settings={await siteSettings()} />
    <h1>Вход в управление сайтом</h1>
    <AdminFeedback error={authMessage(query.error)} saved={query.updated ? "Пароль обновлён. Войдите с новым паролем." : undefined} />
    <form action={login} className="admin-form">
      <label>Электронная почта<input type="email" autoComplete="username" name="email" required maxLength={200} /></label>
      <label>Пароль<input type="password" autoComplete="current-password" name="password" required maxLength={128} /></label>
      <SubmitButton pendingLabel="Входим…">Войти</SubmitButton>
    </form>
    <Link className="text-link" href="/admin/reset">Восстановить доступ</Link>
  </div></main>;
}
