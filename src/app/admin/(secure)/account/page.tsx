import { changePassword } from "@/server/auth-actions";
import { AdminFeedback, AdminHead, PasswordInputs, authMessage } from "@/components/admin-ui";
import { requireUser } from "@/server/auth";

export default async function Account({ searchParams }: { searchParams: Promise<{ error?:string; saved?:string }> }) {
  await requireUser();
  const { error,saved } = await searchParams;
  return <><AdminHead title="Изменить пароль" /><div className="admin-panel admin-narrow">
    <AdminFeedback error={authMessage(error)} saved={saved ? "Пароль обновлён." : undefined} />
    <form action={changePassword} className="admin-form">
      <label>Текущий пароль<input name="current" type="password" maxLength={128} autoComplete="current-password" required /></label>
      <PasswordInputs /><button className="button">Сохранить пароль</button>
    </form>
  </div></>;
}
