"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { requireUser } from "./auth";
import { database } from "./db";
import { normalizeEmail, passwordHash } from "./security";
import { permissions } from "./access";
import { Prisma } from "@/generated/prisma/client";

const uri = "/admin/users";
class UserRule extends Error {}

export async function saveUser(id:string,form:FormData) {
  const operator = await requireUser("users");
  if (id && !z.uuid().safeParse(id).success) redirect(uri + "?error=invalid");
  const checked = z.object({name:z.string().trim().min(2).max(100),email:z.email().max(200),roleKey:z.string().regex(/^[a-z][a-z-]{1,39}$/),
    password:z.union([z.literal(""),z.string().min(14).max(128)])})
    .safeParse({name:form.get("name"),email:normalizeEmail(String(form.get("email") || "")),roleKey:form.get("role"),password:form.get("password") || ""});
  if (!checked.success || (!id && !checked.data.password)) redirect(uri + "?error=invalid");
  const {password,...data} = checked.data;
  const active = !id || form.has("active");
  const encoded = password ? await passwordHash(password) : undefined;
  try {
    await database().$transaction(async (tx)=>{
      await tx.$queryRaw`SELECT key FROM "Role" WHERE key='super' FOR UPDATE`;
      const current = id ? await tx.user.findUnique({where:{id}}) : null;
      if (id && !current) throw new UserRule("invalid");
      if (operator.id === id && (!active || current?.roleKey !== data.roleKey)) throw new UserRule("self");
      if (data.roleKey === "super" && operator.roleKey !== "super") throw new UserRule("super");
      if (current?.roleKey === "super" && operator.roleKey !== "super") throw new UserRule("super");
      const role = await tx.role.findUnique({where:{key:data.roleKey}});
      if (!role) throw new UserRule("invalid");
      if (current?.roleKey==="super" && current.active && (!active || data.roleKey!=="super")) {
        if (await tx.user.count({where:{roleKey:"super",active:true}})<2) throw new UserRule("last");
      }
      const account = current ? await tx.user.update({where:{id},data:{...data,active,passwordHash:encoded}})
        : await tx.user.create({data:{...data,active,passwordHash:encoded!}});
      if (current && (encoded || !active || current.roleKey!==data.roleKey || current.email!==data.email)) {
        await tx.session.deleteMany({where:{userId:id}});
        await tx.resetToken.deleteMany({where:{userId:id}});
      }
      await tx.auditLog.create({data:{userId:operator.id,action:current?"update":"create",entity:"user",entityId:account.id}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } catch (error) {
    redirect(uri + "?error=" + (error instanceof UserRule ? error.message : error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002" ? "email" : "failed"));
  }
  redirect(uri + "?saved=1");
}

export async function updateRole(key:string,form:FormData) {
  const operator = await requireUser("users");
  if (operator.roleKey!=="super" || key==="super" || !/^[a-z][a-z-]{1,39}$/.test(key)) redirect(uri + "?error=super");
  const label = z.string().trim().min(2).max(70).safeParse(form.get("label"));
  const selected = z.array(z.enum(permissions)).max(permissions.length).safeParse(form.getAll("permissions"));
  if (!label.success || !selected.success || selected.data.includes("export") && !selected.data.includes("crm")) redirect(uri + "?error=invalid");
  try {
    await database().$transaction(async(tx)=>{
      await tx.role.update({where:{key},data:{label:label.data,permissions:{set:selected.data.map((key)=>({key}))}}});
      await tx.auditLog.create({data:{userId:operator.id,action:"update",entity:"role",entityId:key}});
    });
  } catch { redirect(uri + "?error=failed"); }
  redirect(uri + "?saved=1");
}
