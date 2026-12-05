import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { categoryNames, statusNames } from "@/lib/site";
import { leadFieldLabels } from "@/config/lead-fields";
import { has, requireUser } from "@/server/auth";
import { eraseLead, saveLeadChanges } from "@/server/crm-actions";
import { database } from "@/server/db";
import { SubmitButton } from "@/components/ui/submit-button";

export default async function LeadDetails({ params,searchParams }: { params:Promise<{id:string}>; searchParams:Promise<{error?:string;saved?:string}> }) {
  const user = await requireUser("crm");
  const [{ id },query] = await Promise.all([params,searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const db = database();
  const [lead, owners] = await Promise.all([
    db.lead.findUnique({where:{id},include:{notification:{include:{deliveries:true}},comments:{include:{author:{select:{name:true}}},orderBy:{createdAt:"desc"}},history:{include:{author:{select:{name:true}}},orderBy:{createdAt:"desc"}}}}),
    db.user.findMany({where:{active:true,role:{permissions:{some:{key:"crm"}}}},select:{id:true,name:true},orderBy:{name:"asc"}}),
  ]);
  if (!lead) notFound();
  const extra = Object.entries(z.record(z.string(),z.string()).parse(lead.details)).map(([key,value]) => [leadFieldLabels[key] || key,value]);
  const utm = Object.entries(z.record(z.string(),z.string()).parse(lead.utm));
  const facts = [["Категория",categoryNames[lead.category]],["Источник",lead.source],["Получена",lead.createdAt.toLocaleString("ru-RU")],["Имя",lead.name],["Организация",lead.organization],["Телефон",lead.phone],["Электронная почта",lead.email],
    ["Комментарий",lead.message],["Версия согласия",lead.consentVersion],["Дата согласия",lead.consentAt.toLocaleString("ru-RU")],...extra,...utm].filter(([,value]) => !!value);
  return <>
    <Link className="text-link" href="/admin/leads">К списку заявок</Link>
    <AdminHead title={"Заявка №" + lead.number} description={categoryNames[lead.category]} />
    <AdminFeedback saved={query.saved ? "Изменения сохранены." : undefined} error={query.error ? "Проверьте значения полей." : undefined} />
    <div className="admin-columns">
      <section className="admin-panel"><h2>Данные обращения</h2><dl className="facts">{facts.map(([key,value]) => <div key={key}><dt>{key}</dt><dd className="formatted">{value}</dd></div>)}</dl></section>
      <section className="admin-panel"><h2>Обработка заявки</h2>
        <form className="admin-form" action={saveLeadChanges.bind(null,id)}>
          <label>Статус<select name="status" defaultValue={lead.status}>{Object.entries(statusNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label>Ответственный<select name="assigned" defaultValue={lead.assignedId || ""}><option value="">Не назначен</option>{owners.map((owner)=><option key={owner.id} value={owner.id}>{owner.name}</option>)}</select></label>
          <label>Внутренний комментарий<textarea name="comment" rows={4} maxLength={4000} /></label>
          <SubmitButton>Сохранить</SubmitButton>
        </form>
      </section>
      <section className="admin-panel"><h2>Внутренние комментарии</h2>{lead.comments.length ? <ul className="admin-log-list">{lead.comments.map((item)=><li key={item.id}><strong>{item.author.name}</strong> · {item.createdAt.toLocaleString("ru-RU")}<p className="formatted">{item.content}</p></li>)}</ul> : <p>Комментариев пока нет.</p>}</section>
      <section className="admin-panel"><h2>История статусов</h2><ul className="admin-log-list">{lead.history.map((item)=><li key={item.id}>
        <strong>{item.previous ? statusNames[item.previous] + " → " : ""}{statusNames[item.next]}</strong><p>{item.author?.name || "Сайт"} · {item.createdAt.toLocaleString("ru-RU")}</p>
      </li>)}</ul></section>
      {!!lead.notification?.deliveries.length && <section className="admin-panel"><h2>Уведомления</h2><ul className="admin-log-list">
        {lead.notification.deliveries.map((item)=><li key={item.id}><strong>{item.channel==="EMAIL" ? "Электронная почта" : "Telegram"}</strong>
          <p>{item.deliveredAt ? "Доставлено" : item.attempts>=6 ? "Попытки исчерпаны" : item.lastError ? "Повторная отправка запланирована" : "Ожидает отправки"}</p></li>)}
      </ul></section>}
    </div>
    {has(user,"erase") && <details className="admin-panel"><summary>Удаление персональных данных</summary>
      <form className="admin-form" action={eraseLead.bind(null,id)}><label className="consent"><input type="checkbox" name="confirm" value="yes" required />Подтверждаю удаление заявки, истории и комментариев</label><button className="button danger">Удалить данные</button></form>
    </details>}
  </>;
}
