import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { settingsSchema } from "@/lib/site";
import { database } from "@/server/db";
import { passwordHash } from "@/server/security";

config({path:".env.test",quiet:true});

export function testDatabaseUrl() {
  const url = new URL(process.env.AIRUS_TEST_DATABASE_URL || "");
  if (!["localhost","127.0.0.1","[::1]"].includes(url.hostname) || !url.pathname.endsWith("_test")) {
    throw new Error("AIRUS_TEST_DATABASE_URL must point to a dedicated local PostgreSQL database ending in _test");
  }
  return url.href;
}

export function testDatabase() {
  process.env.DATABASE_URL = testDatabaseUrl();
  return database();
}

export const runPrefix = "airus-qa-" + randomBytes(5).toString("hex");
export const testPassword = () => "Qa!" + randomBytes(16).toString("base64url");
export async function activateTestConsent() {
  const db = testDatabase();
  const legal = await db.page.findMany({where:{path:{in:["/privacy","/personal-data"]}},include:{blocks:true}});
  const original = await db.siteSettings.findUniqueOrThrow({where:{id:1}});
  if (legal.length!==2) throw new Error("Run db:seed on the dedicated test database");
  const version = runPrefix;
  await db.$transaction(async(tx)=>{
    for (const page of legal) {
      await tx.page.update({where:{id:page.id},data:{status:"PUBLISHED"}});
      await tx.pageBlock.create({data:{pageId:page.id,order:9999,type:"text",data:{type:"text",text:"Тестовый текст для изолированной базы."}}});
    }
    await tx.siteSettings.update({where:{id:1},data:{data:{...settingsSchema.parse(original.data),legalApproved:true,consentVersion:version}}});
  });
  return {version,restore:()=>db.$transaction(async(tx)=>{
    await tx.pageBlock.deleteMany({where:{pageId:{in:legal.map((page)=>page.id)},order:9999}});
    for (const page of legal) await tx.page.update({where:{id:page.id},data:{status:page.status}});
    await tx.siteSettings.update({where:{id:1},data:{data:settingsSchema.parse(original.data)}});
  })};
}

export async function testEmployee(roleKey:string) {
  const password = testPassword();
  const email = runPrefix + "-" + roleKey + "@example.test";
  const user = await testDatabase().user.create({data:{name:runPrefix + " " + roleKey,email,roleKey,passwordHash:await passwordHash(password)}});
  return {id:user.id,email,password};
}
