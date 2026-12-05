import Link from "next/link";
import { AdminHead } from "@/components/admin-ui";
import { requireUser } from "@/server/auth";
import { database } from "@/server/db";
import { pageNumber } from "@/server/public-data";

const actions:Record<string,string> = {login:"Вход",update:"Обновление",create:"Создание",delete:"Удаление",erase:"Удаление данных",copy:"Копирование",upload:"Загрузка","export-csv":"Экспорт CSV","export-xlsx":"Экспорт Excel","change-password":"Смена пароля","password-reset":"Восстановление пароля","console-password-reset":"Сброс из консоли",retention:"Очистка по сроку хранения"};

export default async function Audit({searchParams}:{searchParams:Promise<{page?:string}>}) {
  await requireUser("audit");
  const query = await searchParams;
  const db = database();
  const total = Math.max(1,Math.ceil(await db.auditLog.count()/40));
  const page = Math.min(pageNumber(query.page || ""),total);
  const items = await db.auditLog.findMany({orderBy:{createdAt:"desc"},take:40,skip:(page-1)*40,include:{user:{select:{name:true}}}});
  return <><AdminHead title="Журнал действий" />
    <section className="admin-panel">
      {items.length ? <div className="table-scroll"><table><thead><tr><th>Время</th><th>Сотрудник</th><th>Действие</th><th>Раздел</th><th>ID</th></tr></thead><tbody>
        {items.map((item)=><tr key={item.id}><td>{item.createdAt.toLocaleString("ru-RU")}</td><td>{item.user?.name || "Система"}</td><td>{actions[item.action] || item.action}</td><td>{item.entity}</td><td>{item.entityId}</td></tr>)}
      </tbody></table></div> : <p>Действий пока нет.</p>}
      {total>1 && <div className="pagination">{page>1 && <Link className="button secondary" href={"/admin/audit?page="+(page-1)}>Назад</Link>}<span>Страница {page} из {total}</span>{page<total && <Link className="button secondary" href={"/admin/audit?page="+(page+1)}>Далее</Link>}</div>}
    </section>
  </>;
}
