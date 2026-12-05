import Link from "next/link";
import { requireUser, has } from "@/server/auth";
import { database } from "@/server/db";
import { AdminHead } from "@/components/admin-ui";
import { categoryNames, statusNames } from "@/lib/site";
import { liveNews } from "@/server/public-data";

export default async function Dashboard() {
  const user = await requireUser();
  const db = database();
  const canReadLeads = has(user,"crm");
  const canReadContent = has(user,"content");
  const [leads, statuses, categories, series, content] = await Promise.all([
    canReadLeads ? db.lead.findMany({ take:8, orderBy:{createdAt:"desc"}, select:{id:true,number:true,category:true,status:true,createdAt:true} }) : [],
    canReadLeads ? db.lead.groupBy({ by:["status"], _count:{_all:true} }) : [],
    canReadLeads ? db.lead.groupBy({ by:["category"], _count:{_all:true} }) : [],
    canReadLeads ? db.$queryRaw<{ day:string; count:number }[]>`
      SELECT TO_CHAR(days.day, 'DD.MM') AS day, COUNT("Lead".id)::int AS count
      FROM GENERATE_SERIES((NOW() AT TIME ZONE 'UTC')::date - 13, (NOW() AT TIME ZONE 'UTC')::date, '1 day'::interval) AS days(day)
      LEFT JOIN "Lead" ON "Lead"."createdAt" >= days.day AND "Lead"."createdAt" < days.day + INTERVAL '1 day'
      GROUP BY days.day ORDER BY days.day
    ` : [],
    canReadContent ? Promise.all([
      db.project.count({where:{status:"PUBLISHED"}}), db.news.count({where:liveNews()}),
      db.tent.count({where:{status:"PUBLISHED"}}),db.grainProduct.count({where:{status:"PUBLISHED",active:true}}),
    ]) : [],
  ]);
  const count = (status:string) => statuses.find((item) => item.status === status)?._count._all ?? 0;
  const cards = [
    ...(canReadLeads ? [
      ["Всего заявок",statuses.reduce((sum, item) => sum + item._count._all,0)], ["Новые заявки",count("NEW")],
      ["В обработке",count("PROCESSING")], ["Завершённые",count("COMPLETED")],
    ] : []),
    ...(canReadContent ? [["Опубликованные проекты",content[0]],["Опубликованные новости",content[1]],["Конструкции",content[2]],["Зерновые позиции",content[3]]] : []),
  ];
  return <><AdminHead title="Обзор" description="Публикации и обращения, доступные вашей роли." />
    <div className="metrics">{cards.map(([name,value]) => <section key={name}><span>{name}</span><p>{value}</p></section>)}</div>
    {canReadLeads && <>
      <div className="charts">
        <section className="admin-panel"><h2>Заявки за 14 дней</h2><ol className="bar-chart" aria-label="Заявки по дням">
          {series.map(({day,count}) => <li key={day}><span>{count}</span><meter min={0} max={Math.max(1,...series.map((point)=>point.count))} value={count} aria-label={day + ": " + count} /><small>{day}</small></li>)}
        </ol></section>
        <section className="admin-panel"><h2>По направлениям</h2>{categories.length ? <dl className="facts">{categories.map(({category,_count}) => <div key={category}><dt>{categoryNames[category]}</dt><dd>{_count._all}</dd></div>)}</dl> : <p>Пока нет заявок.</p>}</section>
      </div>
      <section className="admin-panel"><div className="section-head"><h2>Последние обращения</h2><Link className="text-link" href="/admin/leads">Все заявки</Link></div>
        {leads.length ? <div className="table-scroll"><table><thead><tr><th>Номер</th><th>Категория</th><th>Статус</th><th>Получена</th></tr></thead><tbody>
          {leads.map((lead) => <tr key={lead.id}><td><Link className="text-link" href={"/admin/leads/" + lead.id}>№{lead.number}</Link></td><td>{categoryNames[lead.category]}</td><td>{statusNames[lead.status]}</td><td>{lead.createdAt.toLocaleDateString("ru-RU")}</td></tr>)}
        </tbody></table></div> : <p>Новые обращения появятся здесь после отправки формы.</p>}
      </section>
    </>}
  </>;
}
