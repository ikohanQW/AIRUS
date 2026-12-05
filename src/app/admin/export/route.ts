import writeExcelFile from "write-excel-file/node";
import { currentUser, has } from "@/server/auth";
import { crmFilter, csvCell, spreadsheetCell } from "@/server/crm";
import { database } from "@/server/db";
import { categoryNames, statusNames } from "@/lib/site";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user || !has(user,"crm") || !has(user,"export")) return new Response("Forbidden", { status:403 });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Forbidden", { status:403 });
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const format = query.format === "xlsx" ? "xlsx" : "csv";
  const db = database();
  const leads = await db.lead.findMany({ where:crmFilter(query).where, take:5001, orderBy:{createdAt:"desc"}, include:{assigned:{select:{name:true}}} });
  if (leads.length > 5000) return new Response("Уточните фильтры. Лимит одной выгрузки — 5000 заявок.", { status:422 });
  const headings = ["Номер","Создана","Источник","Категория","Статус","Имя","Организация","Телефон","Почта","Комментарий","Менеджер","Параметры","UTM","Версия согласия","Дата согласия"];
  const rows = leads.map((lead) => [
    lead.number,lead.createdAt.toISOString(),lead.source,categoryNames[lead.category],statusNames[lead.status],
    lead.name,lead.organization,lead.phone,lead.email,lead.message,lead.assigned?.name || "",
    JSON.stringify(lead.details),JSON.stringify(lead.utm),lead.consentVersion,lead.consentAt.toISOString(),
  ]);
  await db.auditLog.create({data:{userId:user.id,action:"export-" + format,entity:"lead",entityId:String(rows.length)}});
  const headers = { "Content-Disposition":'attachment; filename="airus-leads.' + format + '"',"Cache-Control":"private, no-store" };
  if (format === "csv") return new Response("\uFEFF" + [headings,...rows].map((row) => row.map(csvCell).join(";")).join("\r\n"), { headers:{...headers,"Content-Type":"text/csv; charset=utf-8"} });
  const cells = [headings.map((value)=>({value,fontWeight:"bold" as const})),
    ...rows.map((row)=>row.map((cell)=>typeof cell==="string" ? spreadsheetCell(cell) : cell)),
  ];
  const file = await writeExcelFile(cells,{sheet:"Заявки"}).toBuffer();
  return new Response(new Uint8Array(file), { headers:{...headers,"Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"} });
}
