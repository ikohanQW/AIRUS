import Link from "next/link";
import { notFound } from "next/navigation";
import { isEntityId, readEntity } from "@/server/admin-content";
import { requireUser } from "@/server/auth";
import { blockSchema } from "@/lib/site";
import { PageBlock } from "@/components/page-blocks";

export default async function Preview({params}:{params:Promise<{id:string}>}) {
  await requireUser("content");
  const {id} = await params;
  if (!isEntityId("pages",id)) notFound();
  const row = await readEntity("pages",id);
  if (!row) notFound();
  return <>
    <div className="admin-panel"><p>Предпросмотр сохранённых блоков</p><Link className="text-link" href={"/admin/manage/pages/" + id}>К редактированию</Link></div>
    <div className="admin-preview">
      {row.path!=="/" && <section className="page-intro"><div className="wrap"><h1>{row.title}</h1>{row.description ? <p>{String(row.description)}</p> : null}</div></section>}
      {row.blocks?.map(({enabled,data},index)=>{
        const checked = blockSchema.safeParse(data);
        return enabled && checked.success ? <PageBlock key={index} block={checked.data} context={{ source:row.path || "/",formId:"preview-"+index,draft:true }} /> : null;
      })}
    </div>
  </>;
}
