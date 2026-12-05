import Link from "next/link";
import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { requireUser } from "@/server/auth";
import { database } from "@/server/db";
import { saveUser, updateRole } from "@/server/user-actions";
import { permissions } from "@/server/access";
import { insensitive, pageNumber, queryValue } from "@/server/public-data";

const descriptions = {content:"Управление контентом",media:"Медиатека",settings:"Настройки сайта",crm:"Доступ к заявкам",export:"Выгрузка заявок",erase:"Удаление данных заявок",users:"Управление сотрудниками",audit:"Журнал действий"};
type Account = {id:string;name:string;email:string;active:boolean;roleKey:string};
function EmployeeForm({record,roles,operator}:{record?:Account;roles:{key:string;label:string}[];operator:string}) {
  const self = record?.id===operator;
  return <form className="admin-form" action={saveUser.bind(null,record?.id || "")}>
    <div className="admin-fields">
      <label>Имя<input name="name" required maxLength={100} defaultValue={record?.name}/></label>
      <label>Электронная почта<input type="email" name="email" required maxLength={200} defaultValue={record?.email}/></label>
      <label>Роль<select name="role" defaultValue={record?.roleKey || "editor"}>{roles.filter((item)=>!self || item.key===record?.roleKey).map(({key,label})=><option key={key} value={key}>{label}</option>)}</select></label>
      <label>{record ? "Новый пароль, если нужно изменить" : "Первоначальный пароль"}<input name="password" type="password" minLength={14} maxLength={128} required={!record} autoComplete="new-password" /></label>
      {record && (self ? <input type="hidden" name="active" value="1"/> : <label className="consent"><input name="active" type="checkbox" defaultChecked={record.active}/>Аккаунт активен</label>)}
    </div>
    <button className="button">{record ? "Сохранить сотрудника" : "Добавить сотрудника"}</button>
  </form>;
}
export default async function UsersPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  const user = await requireUser("users");
  const query = await searchParams;
  const q = queryValue(query,"q");
  const filter = insensitive(q);
  const where = {OR:filter ? [{name:filter},{email:filter}] : undefined};
  const db = database();
  const [count,roles] = await Promise.all([db.user.count({where}),db.role.findMany({include:{permissions:true},orderBy:{key:"asc"}})]);
  const total = Math.max(1,Math.ceil(count/25));
  const page = Math.min(pageNumber(queryValue(query,"page")),total);
  const users = await db.user.findMany({where,skip:(page-1)*25,take:25,orderBy:{name:"asc"},select:{id:true,name:true,email:true,active:true,roleKey:true}});
  const href = (page:number) => "/admin/users?" + new URLSearchParams({q,page:String(page)}).toString();
  const error = ({
    invalid:"Проверьте поля и разрешения.",self:"Собственную роль или активность изменить нельзя.",last:"Должен остаться активный суперадминистратор.",
    super:"Изменить эту роль или аккаунт может только суперадминистратор.",email:"Электронная почта уже используется.",failed:"Изменения не сохранены.",
  } as Record<string,string>)[queryValue(query,"error")];
  const manageable = roles.filter((role)=>user.roleKey==="super" || role.key!=="super");
  return <>
    <AdminHead title="Сотрудники и роли"/>
    <AdminFeedback error={error} saved={query.saved ? "Изменения сохранены." : undefined} />
    <section className="admin-panel"><h2>Добавить сотрудника</h2><EmployeeForm roles={manageable} operator={user.id}/></section>
    <section className="admin-panel"><h2>Сотрудники</h2>
      <form className="filters filters-compact" action="/admin/users"><label>Поиск по имени или почте<input name="q" defaultValue={q}/></label><button className="button">Найти</button></form>
      {users.map((record)=><details className="admin-record" key={record.id}><summary>{record.name} · {record.email} · {roles.find(({key})=>key===record.roleKey)?.label}</summary>
        {record.roleKey==="super" && user.roleKey!=="super" ? <p>Управление доступно суперадминистратору.</p> : <EmployeeForm record={record} roles={manageable} operator={user.id}/>}
      </details>)}
      {!users.length && <p>Сотрудники не найдены.</p>}
      {total>1 && <div className="pagination">
        {page>1 && <Link className="button secondary" href={href(page-1)}>Назад</Link>}<span>Страница {page} из {total}</span>{page<total && <Link className="button secondary" href={href(page+1)}>Далее</Link>}
      </div>}
    </section>
    {user.roleKey==="super" && <section className="admin-panel"><h2>Разрешения ролей</h2>
      {roles.filter(({key})=>key!=="super").map((role)=><details className="admin-record" key={role.key}><summary>{role.label}</summary>
        <form className="admin-form" action={updateRole.bind(null,role.key)}>
          <label>Название роли<input name="label" required maxLength={70} defaultValue={role.label}/></label>
          <div className="admin-fields">{permissions.map((key)=><label className="consent" key={key}><input name="permissions" type="checkbox" value={key} defaultChecked={role.permissions.some((item)=>item.key===key)}/>{descriptions[key]}</label>)}</div>
          <button className="button">Сохранить роль</button>
        </form>
      </details>)}
    </section>}
  </>;
}
