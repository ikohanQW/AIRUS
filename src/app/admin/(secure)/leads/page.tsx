import Link from "next/link";
import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { categoryNames, statusNames } from "@/lib/site";
import { variantsCategories } from "@/config/lead-fields";
import { requireUser, has } from "@/server/auth";
import { crmFilter } from "@/server/crm";
import { database } from "@/server/db";
import { pageNumber } from "@/server/public-data";

export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("crm");
  const { where,get } = crmFilter(await searchParams);
  const db = database();
  const count = await db.lead.count({where});
  const pageSize = 25;
  const total = Math.max(1,Math.ceil(count/pageSize));
  const page = Math.min(pageNumber(get("page")),total);
  const items = await db.lead.findMany({where, include:{assigned:{select:{name:true}}}, orderBy:{createdAt:"desc"},take:pageSize,skip:(page-1)*pageSize});
  const selected = ["q","category","status","from","to"].flatMap((key) => get(key) ? [[key, get(key)]] : []);
  const href = (path:string, extra:string[][]) => path + "?" + new URLSearchParams([...selected,...extra]).toString();
  return <>
    <AdminHead title="Заявки" description={count + " по выбранным условиям"} />
    <AdminFeedback saved={get("erased") ? "Персональные данные заявки удалены." : undefined} />
    <section className="admin-panel">
      <form className="filters" action="/admin/leads">
        <label>Поиск<input name="q" defaultValue={get("q")} placeholder="Номер, имя, организация, контакты" /></label>
        <label>Категория<select name="category" defaultValue={get("category")}><option value="">Все категории</option>{variantsCategories.general.map(key=><option key={key} value={key}>{categoryNames[key]}</option>)}</select></label>
        <label>Статус<select name="status" defaultValue={get("status")}><option value="">Все статусы</option>{Object.entries(statusNames).map(([key,title])=><option key={key} value={key}>{title}</option>)}</select></label>
        <label>Дата с<input type="date" name="from" defaultValue={get("from")} /></label><label>Дата по<input type="date" name="to" defaultValue={get("to")} /></label>
        <div className="button-row filter-buttons"><button className="button">Найти</button><Link className="button secondary" href="/admin/leads">Сбросить</Link>
          {has(user,"export") && <><a className="button secondary" href={href("/admin/export",[["format","csv"]])}>Экспорт CSV</a><a className="button secondary" href={href("/admin/export",[["format","xlsx"]])}>Экспорт Excel</a></>}
        </div>
      </form>
      {items.length ? <div className="table-scroll"><table><thead><tr><th>Номер</th><th>Заявитель</th><th>Категория</th><th>Статус</th><th>Менеджер</th><th>Дата</th></tr></thead><tbody>
        {items.map((item) => <tr key={item.id}><td><Link className="text-link" href={"/admin/leads/" + item.id}>№{item.number}</Link></td><td>{item.name}{item.organization && " · " + item.organization}</td><td>{categoryNames[item.category]}</td><td>{statusNames[item.status]}</td><td>{item.assigned?.name || "—"}</td><td>{item.createdAt.toLocaleDateString("ru-RU")}</td></tr>)}
      </tbody></table></div> : <p>Заявки не найдены.</p>}
      {total > 1 && <div className="pagination">
        {page > 1 && <Link className="button secondary" href={href("/admin/leads",[["page",String(page-1)]])}>Назад</Link>}
        <span>Страница {page} из {total}</span>
        {page < total && <Link className="button secondary" href={href("/admin/leads",[["page",String(page+1)]])}>Далее</Link>}
      </div>}
    </section>
  </>;
}
