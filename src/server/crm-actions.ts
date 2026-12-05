"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { database } from "./db";
import { requireUser } from "./auth";
import { statusKeys } from "@/lib/site";

export async function saveLeadChanges(id: string, form: FormData) {
  const user = await requireUser("crm");
  const input = z.object({ id:z.uuid(), status:z.enum(statusKeys), assigned:z.union([z.literal(""),z.uuid()]), comment:z.string().trim().max(4000) })
    .safeParse({ id,status:form.get("status"),assigned:form.get("assigned"),comment:form.get("comment") });
  if (!input.success) redirect("/admin/leads/" + id + "?error=invalid");
  const { status,assigned,comment } = input.data;
  const db = database();
  const result = await db.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<{ status: typeof status; assignedId: string | null }[]>`SELECT status, "assignedId" FROM "Lead" WHERE id = ${id} FOR UPDATE`;
    if (!locked) return "gone";
    if (assigned) {
      const owner = await tx.user.findUnique({ where:{id:assigned,active:true,role:{permissions:{some:{key:"crm"}}}}, select:{id:true} });
      if (!owner) return "invalid";
    }
    if (locked.status !== status || locked.assignedId !== (assigned || null)) {
      await tx.lead.update({ where:{id}, data:{status,assignedId:assigned || null} });
    }
    if (locked.status !== status) await tx.leadStatusHistory.create({ data:{leadId:id,authorId:user.id,previous:locked.status,next:status} });
    if (comment) await tx.leadComment.create({ data:{leadId:id,authorId:user.id,content:comment} });
    if (locked.status !== status || locked.assignedId !== (assigned || null) || comment) {
      await tx.auditLog.create({ data:{userId:user.id,action:"update",entity:"lead",entityId:id} });
    }
    return "saved";
  });
  redirect(result === "saved" ? "/admin/leads/" + id + "?saved=1" : "/admin/leads/" + id + "?error=" + result);
}

export async function eraseLead(id: string, form: FormData) {
  const user = await requireUser("erase");
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "yes") redirect("/admin/leads");
  const db = database();
  await db.$transaction(async (tx) => {
    const result = await tx.lead.deleteMany({ where:{id} });
    if (result.count) await tx.auditLog.create({ data:{userId:user.id,action:"erase",entity:"lead",entityId:id} });
  });
  redirect("/admin/leads?erased=1");
}
