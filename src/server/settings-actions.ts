"use server";

import { redirect } from "next/navigation";
import { settingsSchema } from "@/lib/site";
import { settingsSections } from "@/config/settings-fields";
import { requireUser } from "./auth";
import { database } from "./db";
import { assetReferences } from "./admin-content";
import { Prisma } from "@/generated/prisma/client";

function list(text:string) {
  return text.split(/\r?\n/).filter((line)=>line.trim()).map((line)=>{
    const [label,...href] = line.split("|");
    return {label:label.trim(),href:href.join("|").trim()};
  });
}
function contrast(hex:string) {
  const parts = (hex.slice(1).match(/../g) || []).map((part)=>{
    const channel = parseInt(part,16)/255;
    return channel <= .04045 ? channel/12.92 : ((channel+.055)/1.055)**2.4;
  });
  return 1.05/(parts[0]*.2126 + parts[1]*.7152 + parts[2]*.0722 + .05);
}

export async function saveSettings(form:FormData) {
  const user = await requireUser("settings");
  const path = "/admin/settings";
  const input = Object.fromEntries(settingsSections.flatMap(({fields})=>fields.map((field)=>{
    const [key,,kind] = field.length===3 ? field : [field[0],field[1],undefined];
    const raw = String(form.get(key) || "").trim();
    return [key,kind==="check" ? form.has(key) : kind==="number" ? Number(raw) : kind==="links" ? list(raw) : raw];
  })));
  const checked = settingsSchema.safeParse(input);
  if (!checked.success || !checked.data.name || !checked.data.wordmark) redirect(path + "?error=invalid");
  const data = checked.data;
  if ([data.ink,data.accent].some((hex)=>contrast(hex)<4.5)) redirect(path + "?error=contrast");
  let result:string;
  try {
    result = await database().$transaction(async (tx)=>{
      if (!await assetReferences(tx,[data.logo,data.logoLight,data.favicon,data.companyCard,data.ogImage])) return "media";
      if (data.companyCard.startsWith("/media/") && !await tx.media.count({where:{id:data.companyCard.slice(7),mime:"application/pdf"}})) return "media";
      if (data.legalApproved) {
        const pages = await tx.page.count({where:{path:{in:["/privacy","/personal-data"]},status:"PUBLISHED",blocks:{some:{enabled:true,type:"text"}}}});
        if (!data.consentVersion || pages!==2) return "approval";
      }
      await tx.siteSettings.upsert({where:{id:1},update:{data},create:{data}});
      await tx.auditLog.create({data:{userId:user.id,action:"update",entity:"settings",entityId:"1"}});
      return "";
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } catch { redirect(path + "?error=failed"); }
  redirect(path + (result ? "?error=" + result : "?saved=1"));
}
