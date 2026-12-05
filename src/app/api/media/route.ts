import { z } from "zod";
import { database } from "@/server/db";
import { currentUser, has } from "@/server/auth";
import { sameOrigin, allowedAttempt } from "@/server/security";
import { inspectFile, MAX_UPLOAD } from "@/server/media";
import { removeStoredFile, uploadFile } from "@/server/storage";

export async function POST(request:Request) {
  const user = await currentUser();
  if (!user || !has(user,"media") || !sameOrigin(request)) return Response.json({error:"Доступ закрыт."},{status:403});
  const length = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1 || length > MAX_UPLOAD + 16_384) return Response.json({error:"Максимальный размер файла — 8 МБ."},{status:413});
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) return Response.json({error:"Неверный формат запроса."},{status:415});
  if (!await allowedAttempt("media-upload",user.id,30,15)) return Response.json({error:"Слишком много попыток. Попробуйте позже."},{status:429});
  let storageKey:string|undefined;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({error:"Выберите файл."},{status:400});
    const title = z.string().trim().min(1).max(180).parse(String(form.get("title") || file.name).replace(/[\x00-\x1f]/g,""));
    const alt = z.string().trim().max(250).parse(form.get("alt") || "");
    const inspected = await inspectFile(Buffer.from(await file.arrayBuffer()));
    const key = crypto.randomUUID() + "." + inspected.extension;
    await uploadFile(key,inspected.content,inspected.mime);
    storageKey = key;
    const item = await database().$transaction(async (tx)=>{
      const saved = await tx.media.create({data:{title,alt,mime:inspected.mime,storageKey:key,size:inspected.content.length,width:inspected.width,height:inspected.height,public:form.has("public")}});
      await tx.auditLog.create({data:{userId:user.id,action:"upload",entity:"media",entityId:saved.id}});
      return saved;
    });
    return Response.json({id:item.id},{status:201});
  } catch {
    if (storageKey) {
      try { await removeStoredFile(storageKey); } catch { console.error("Could not remove an orphan AIRUS upload"); }
      return Response.json({error:"Не удалось зарегистрировать файл в медиатеке."},{status:503});
    }
    return Response.json({error:"Проверьте название, размер и формат файла. Поддерживаются JPG, PNG, WebP, AVIF и PDF."},{status:400});
  }
}
