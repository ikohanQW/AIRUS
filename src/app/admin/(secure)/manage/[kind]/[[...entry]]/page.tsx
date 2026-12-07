import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { BlockEditor } from "@/components/block-editor";
import { entityGroup, entityGroups, extraLink, type AdminField } from "@/config/admin";
import { blockSchema, dateInput, publicationNames, publications, publicDirectionKeys } from "@/lib/site";
import { contentModel, fieldOptions, isEntityId, listWhere, readEntity, type EntityRow } from "@/server/admin-content";
import { copyTent, deleteContent, saveContent } from "@/server/admin-content-actions";
import { requireUser } from "@/server/auth";
import { database } from "@/server/db";
import { pageNumber, queryValue } from "@/server/public-data";
import { SubmitButton } from "@/components/ui/submit-button";

type Props = {params:Promise<{kind:string;entry?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};

function value(field:AdminField,row:EntityRow|null) {
  if (field.key === "seoTitle") return row?.seo?.title || "";
  if (field.key === "seoDescription") return row?.seo?.description || "";
  if (field.key === "seoImage") return row?.seo?.image || "";
  if (field.kind === "pairs") return row?.specifications?.map(({name,value})=>name+" | "+value).join("\n") || "";
  const initial = row?.[field.key];
  if (initial instanceof Date) return dateInput(initial);
  return initial === undefined || initial === null ? String(initial === null ? "" : field.defaultValue ?? "") : String(initial);
}
function EditField({ field,row }: {field:AdminField;row:EntityRow|null}) {
  const {key,label,kind,required,limit,options,help} = field;
  const initial = value(field,row);
  if (kind === "check") return <label className="consent"><input type="checkbox" name={key} defaultChecked={initial==="true"} />{label}</label>;
  const noBlank = !field.reference && required;
  const readOnly = key === "path" && row?.system;
  return <label className={kind==="area" || kind==="pairs" || kind==="gallery" || key==="image" ? "form-wide" : undefined}>
    {label}
    {kind==="area" || kind==="pairs" ? <textarea name={key} defaultValue={initial} required={required} rows={4} maxLength={limit} />
      : kind==="select" || kind==="gallery" ? <select name={key} multiple={kind==="gallery"} required={required} defaultValue={kind==="gallery" ? row?.images?.map(({mediaId})=>mediaId) || [] : initial}>
        {kind!=="gallery" && !noBlank && <option value="">{required ? "Выберите файл" : "Не выбрано"}</option>}
        {options?.map(({value,label})=><option key={value} value={value}>{label}</option>)}
      </select>
      : <input name={key} type={kind || "text"} readOnly={readOnly} defaultValue={initial} required={required} maxLength={limit} min={kind==="number"?0:undefined} step={field.step}/>}
    {help && <small>{help}</small>}
    {kind==="gallery" && <small>Для выбора нескольких файлов удерживайте Ctrl или ⌘.</small>}
  </label>;
}

export default async function Manage({params,searchParams}:Props) {
  await requireUser("content");
  const [{kind:segment,entry=[]},query] = await Promise.all([params,searchParams]);
  const kind = entityGroup(segment);
  if (!kind || entry.length>1) notFound();
  const config = entityGroups[kind];
  const fields = (config.rules as readonly [AdminField,unknown][]).map(([field])=>field);
  const base = "/admin/manage/" + kind;
  const id = entry[0];
  const error = queryValue(query,"error");
  const db = database();

  if (!id) {
    const category = extraLink(kind);
    const q = queryValue(query,"q");
    const status = publications.find((item)=>item===queryValue(query,"status"));
    const where = listWhere(kind,q,status);
    const delegate = contentModel(db,kind);
    const count = await delegate.count({where});
    const total = Math.max(1,Math.ceil(count/25));
    const page = Math.min(pageNumber(queryValue(query,"page")),total);
    const rows = await delegate.findMany({where,take:25,skip:(page-1)*25,orderBy:{title:"asc"}});
    const href = (page:number) => base + "?" + new URLSearchParams({q,status:status || "",page:String(page)}).toString();
    return <>
      <AdminHead title={config.title} href={config.new ? base+"/new" : undefined} label="Добавить" />
      <AdminFeedback saved={query.deleted ? "Запись удалена." : undefined} />
      <div className="admin-panel">
        <form action={base} className="filters filters-compact">
          <label>Поиск по названию<input name="q" defaultValue={q} /></label>
          {fields.some(({key})=>key==="status") && <label>Статус<select name="status" defaultValue={status || ""}><option value="">Все статусы</option>{Object.entries(publicationNames).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
          <button className="button">Найти</button>{category && <Link className="button secondary" href={"/admin/manage/" + category.href}>{category.label}</Link>}
        </form>
        {rows.length ? <div className="table-scroll"><table><thead><tr><th>Название</th><th>URL</th><th>Статус</th></tr></thead><tbody>
          {rows.map((row)=><tr key={row.id || row.key}><td><Link className="text-link" href={base + "/" + (row.id || row.key)}>{row.title}</Link></td>
            <td>{row.path || row.slug || "—"}</td><td>{row.status ? (row.status==="PUBLISHED" && row.publishedAt && row.publishedAt>new Date() ? "Запланировано" : publicationNames[row.status]) : "—"}</td>
          </tr>)}
        </tbody></table></div> : <p>Записей пока нет.</p>}
        {total>1 && <div className="pagination">
          {page>1 && <Link className="button secondary" href={href(page-1)}>Назад</Link>}<span>Страница {page} из {total}</span>{page<total && <Link className="button secondary" href={href(page+1)}>Далее</Link>}
        </div>}
      </div>
    </>;
  }

  const isNew = id === "new";
  if (isNew ? !config.new : !isEntityId(kind,id)) notFound();
  const [row,resolved,media,projects,news] = await Promise.all([
    isNew ? null : readEntity(kind,id),fieldOptions(fields),
    kind==="pages" ? db.media.findMany({where:{mime:{startsWith:"image/"}},select:{id:true,title:true,public:true},orderBy:{title:"asc"}}) : [],
    kind==="pages" ? db.project.findMany({where:{direction:{in:[...publicDirectionKeys]}},select:{id:true,title:true},orderBy:{title:"asc"}}) : [],
    kind==="pages" ? db.news.findMany({select:{id:true,title:true},orderBy:{title:"asc"}}) : [],
  ]);
  if (!isNew && !row) notFound();
  const preview = row && kind==="pages" ? "/admin/preview/" + id : undefined;
  const initial = row?.blocks?.flatMap(({data,enabled})=>{
    const parsed = blockSchema.safeParse(data);
    return parsed.success ? [{enabled,block:parsed.data}] : [];
  }) || [];
  const legal = row && ["/privacy","/personal-data"].includes(row.path || "");
  const canDelete = row && !row.system && kind !== "services" && row.status !== "PUBLISHED";
  return <>
    <Link className="text-link" href={base}>{config.title}</Link>
    <AdminHead title={row?.title || "Новая запись"} description={row?.path || undefined} href={preview} label="Предпросмотр" />
    <AdminFeedback error={error || undefined} saved={query.saved ? "Изменения сохранены." : undefined} />
    {legal && <p className="form-notice">После изменения текста опубликуйте оба юридических документа, укажите версию согласия и подтвердите документы в настройках сайта.</p>}
    <section className="admin-panel">
      <form className="admin-form" action={saveContent.bind(null,kind,isNew ? "" : id)}>
        <div className="admin-fields">{resolved.map((field)=><EditField field={field} row={row} key={field.key} />)}</div>
        {kind==="pages" && <BlockEditor initial={initial}
          media={media.map(({id,title,public:visible})=>({value:"/media/"+id,label:title + (visible ? "" : " (закрытый файл)")}))}
          projects={projects.map(({id,title})=>({value:id,label:title}))} news={news.map(({id,title})=>({value:id,label:title}))} />}
        <div className="button-row"><SubmitButton>Сохранить</SubmitButton><Link className="button secondary" href={base}>К списку</Link></div>
      </form>
    </section>
    {row && kind==="tents" && <form className="admin-panel" action={copyTent.bind(null,id)}><button className="button secondary">Создать копию как черновик</button></form>}
    {canDelete && <details className="admin-panel"><summary>Удаление записи</summary>
      <form className="admin-form" action={deleteContent.bind(null,kind,id)}><label className="consent"><input type="checkbox" name="confirm" value="yes" required />Подтверждаю удаление</label><button className="button danger">Удалить запись</button></form>
    </details>}
  </>;
}
