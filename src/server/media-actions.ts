"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "./auth";
import { database } from "./db";
import { mediaInUse } from "./media";
import { removeStoredFile } from "./storage";
import { Prisma } from "@/generated/prisma/client";

const base = "/admin/media";
export async function updateMedia(id:string,form:FormData) {
  const user = await requireUser("media");
  if (!z.uuid().safeParse(id).success) redirect(base);
  const checked = z.object({title:z.string().trim().min(1).max(180),alt:z.string().trim().max(250)})
    .safeParse({title:form.get("title"),alt:form.get("alt")});
  if (!checked.success) redirect(base + "?error=invalid");
  const visible = form.has("public");
  let result: boolean;
  try {
    result = await database().$transaction(async (tx)=>{
      const file = await tx.media.findUnique({where:{id}});
      if (!file) return false;
      if (file.public && !visible && await mediaInUse(id,tx)) return false;
      await tx.media.update({where:{id},data:{...checked.data,public:visible}});
      await tx.auditLog.create({data:{userId:user.id,action:"update",entity:"media",entityId:id}});
      return true;
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } catch { redirect(base + "?error=failed"); }
  redirect(base + (result ? "?saved=1" : "?error=linked"));
}

export async function deleteMedia(id:string,form:FormData) {
  const user = await requireUser("media");
  if (form.get("confirm")!=="yes" || !z.uuid().safeParse(id).success) redirect(base + "?error=invalid");
  let key:string|null;
  try {
    key = await database().$transaction(async (tx)=>{
      if (await mediaInUse(id,tx)) return null;
      const deleted = await tx.media.delete({where:{id}});
      await tx.auditLog.create({data:{userId:user.id,action:"delete",entity:"media",entityId:id}});
      return deleted.storageKey;
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } catch { redirect(base + "?error=failed"); }
  if (!key) redirect(base + "?error=linked");
  try { await removeStoredFile(key); } catch { redirect(base + "?error=storage"); }
  redirect(base + "?saved=1");
}
