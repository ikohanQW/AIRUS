import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { inputLead } from "@/lib/leads";
import { assetPath, blockSchema, publicLink, settingsSchema } from "@/lib/site";
import { csvCell } from "@/server/crm";
import { pageNumber, tentFilter } from "@/server/public-data";
import { passwordHash, passwordValid } from "@/server/security";
import { inspectFile } from "@/server/media";

const lead = {
  submissionId:randomUUID(),source:"/contacts",variant:"general",category:"GENERAL",name:"Тестовая заявка",
  email:"qa@example.test",phone:"",organization:"",message:"",consent:true,consentVersion:"1",honeypot:"",details:{},utm:{},
};
test("validates contact information and active consent input",()=>{
  assert.equal(inputLead.safeParse(lead).success,true);
  assert.equal(inputLead.safeParse({...lead,email:""}).success,false);
  assert.equal(inputLead.safeParse({...lead,consent:false}).success,false);
  assert.equal(inputLead.safeParse({...lead,honeypot:"auto"}).success,false);
});
test("validates rental dates, quantity and commercial categories",()=>{
  const rent = {...lead,variant:"tents",category:"TENTS",details:{quantity:"2",startDate:"2027-01-03",endDate:"2027-01-05"}};
  assert.equal(inputLead.safeParse(rent).success,true);
  assert.equal(inputLead.safeParse({...rent,details:{...rent.details,quantity:"-2"}}).success,false);
  assert.equal(inputLead.safeParse({...rent,details:{...rent.details,endDate:"2027-01-01"}}).success,false);
  assert.equal(inputLead.safeParse({...rent,details:{startDate:"2027-02-31"}}).success,false);
  assert.equal(inputLead.safeParse({...lead,variant:"grain",category:"GRAIN_SELL",details:{volume:"1.25"}}).success,true);
  assert.equal(inputLead.safeParse({...lead,variant:"grain",category:"EVENTS"}).success,false);
});
test("checks safe URL protocols, asset paths and structured page blocks",()=>{
  assert.equal(publicLink.safeParse("javascript:alert(1)").success,false);
  assert.equal(publicLink.safeParse("//example.test").success,false);
  assert.equal(publicLink.safeParse("/\\example.test").success,false);
  assert.equal(assetPath.safeParse("/images/../unsafe").success,false);
  assert.equal(blockSchema.safeParse({type:"script",text:"invalid"}).success,false);
  assert.equal(blockSchema.safeParse({type:"faq",items:[{question:"Вопрос",answer:"Ответ"}]}).success,true);
  assert.equal(settingsSchema.parse({}).legalApproved,false);
});
test("filters public tents and quotes spreadsheet cells",()=>{
  const filter = tentFilter({category:"pavilions",capacity:"20",price:"1000",available:"yes",sort:"price"});
  assert.deepEqual(filter.where.category,{slug:"pavilions"});
  assert.deepEqual(filter.where.capacity,{gte:20});
  assert.deepEqual(filter.where.price,{lte:1000});
  assert.equal(filter.where.available,true);
  assert.equal(pageNumber("invalid"),1);
  assert.equal(csvCell('Пример "цитаты"'),'"Пример ""цитаты"""');
  assert.equal(csvCell("=2+2"),"\"'=2+2\"");
});
test("checks Argon2 hashes and recognizes only supported uploaded formats",async()=>{
  const encoded = await passwordHash("long-audit-password");
  assert.match(encoded,/^\$argon2id\$/);
  assert.equal(await passwordValid(encoded,"long-audit-password"),true);
  assert.equal(await passwordValid(encoded,"different-audit-password"),false);
  await assert.rejects(inspectFile(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"/>")));
  const image = await inspectFile(await import("node:fs/promises").then((fs)=>fs.readFile("public/images/research.webp")));
  assert.equal(image.mime,"image/webp");
  assert.ok(image.width && image.height);
});
