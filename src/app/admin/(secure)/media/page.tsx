import Link from "next/link";
import Image from "next/image";
import { FileText } from "lucide-react";
import { database } from "@/server/db";
import { requireUser } from "@/server/auth";
import { deleteMedia, updateMedia } from "@/server/media-actions";
import { insensitive, pageNumber, queryValue } from "@/server/public-data";
import { AdminFeedback, AdminHead } from "@/components/admin-ui";
import { MediaUpload } from "@/components/media-upload";

export default async function MediaLibrary({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  await requireUser("media");
  const query = await searchParams;
  const q = queryValue(query,"q");
  const where = {title:insensitive(q)};
  const db = database();
  const total = Math.max(1,Math.ceil(await db.media.count({where})/18));
  const page = Math.min(pageNumber(queryValue(query,"page")),total);
  const items = await db.media.findMany({where,skip:(page-1)*18,take:18,orderBy:{createdAt:"desc"}});
  const href = (page:number) => "/admin/media?" + new URLSearchParams({q,page:String(page)}).toString();
  const error = ({
    invalid:"Проверьте поля и подтверждение.",linked:"Файл используется. Удалите ссылки на него из контента.",
    failed:"Изменения не сохранены. Повторите попытку.",storage:"Ссылка удалена. Очистите файл в хранилище по журналу операции.",
  } as Record<string,string>)[queryValue(query,"error")];
  return <><AdminHead title="Медиатека" />
    <AdminFeedback error={error} saved={query.saved ? "Изменения сохранены." : undefined} />
    <section className="admin-panel"><h2>Загрузка файла</h2><MediaUpload /></section>
    <section className="admin-panel"><form className="filters filters-compact" action="/admin/media"><label>Поиск по названию<input name="q" defaultValue={q} /></label><button className="button">Найти</button></form>
      {items.length ? <div className="media-grid">{items.map((item)=><article className="media-card" key={item.id}>
        <a href={"/media/"+item.id} className="media-preview" aria-label={"Открыть " + item.title}>
          {item.mime.startsWith("image/") ? <Image unoptimized src={"/media/"+item.id} alt={item.alt} width={280} height={180}/> : <FileText size={36}/>}
        </a>
        <h3>{item.title}</h3><p>{item.public ? "Публичный файл" : "Только для сотрудников"} · {Math.ceil(item.size / 1024)} КБ</p>
        <code>{"/media/"+item.id}</code>
        <details><summary>Редактировать</summary>
          <form action={updateMedia.bind(null,item.id)} className="admin-form">
            <label>Название<input name="title" required defaultValue={item.title} maxLength={180} /></label>
            <label>Альтернативный текст<input name="alt" defaultValue={item.alt} maxLength={250} /></label>
            <label className="consent"><input type="checkbox" name="public" defaultChecked={item.public} />Публичный файл</label>
            <button className="button">Сохранить</button>
          </form>
          <form className="admin-form" action={deleteMedia.bind(null,item.id)}>
            <label className="consent"><input type="checkbox" name="confirm" value="yes" required />Подтверждаю удаление</label>
            <button className="button danger">Удалить файл</button>
          </form>
        </details>
      </article>)}</div> : <p>Файлы не найдены.</p>}
      {total>1 && <div className="pagination">
        {page>1 && <Link className="button secondary" href={href(page-1)}>Назад</Link>}<span>Страница {page} из {total}</span>{page<total && <Link className="button secondary" href={href(page+1)}>Далее</Link>}
      </div>}
    </section>
  </>;
}
