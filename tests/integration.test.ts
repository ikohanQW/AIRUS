import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { activateTestConsent, runPrefix, testDatabase } from "./database";
import { allowedAttempt } from "@/server/security";
import { saveLead } from "@/server/leads";
import { inputLead } from "@/lib/leads";
import { database } from "@/server/db";

const db = testDatabase();
after(async()=>{ await db.$disconnect(); });

test("uses atomic PostgreSQL rate limits across concurrent rather than in-memory checks",async()=>{
  assert.equal(database(),db);
  const results = await Promise.all(Array.from({length:8},()=>allowedAttempt("qa",runPrefix,3,1)));
  assert.equal(results.filter(Boolean).length,3);
});

test("persists one lead, one history entry and one internal notification for retries",async()=>{
  const fixture = await activateTestConsent();
  const submissionId = randomUUID();
  const input = {
    submissionId,category:"RESEARCH",variant:"research",source:"/services/research",name:runPrefix,
    organization:"",phone:"",email:"audit@example.test",message:"Заявка на проверку",consent:true,
    consentVersion:fixture.version,honeypot:"",details:{goal:"Проверка"},utm:{utm_source:"qa"},
  };
  try {
    await assert.rejects(saveLead(inputLead.parse({...input,consentVersion:"obsolete"})),/обновился/);
    const saved = await Promise.all([saveLead(inputLead.parse(input)),saveLead(inputLead.parse(input))]);
    assert.deepEqual(saved[0],saved[1]);
    const row = await db.lead.findUniqueOrThrow({where:{id:submissionId},include:{history:true,notification:true}});
    assert.equal(row.consentVersion,fixture.version);
    assert.equal(row.category,"RESEARCH");
    assert.equal(row.history.length,1);
    assert.equal(row.history[0].next,"NEW");
    assert.deepEqual(row.utm,{utm_source:"qa"});
    assert.ok(row.notification);
  } finally {
    await db.lead.deleteMany({where:{id:submissionId}});
    await fixture.restore();
  }
});
