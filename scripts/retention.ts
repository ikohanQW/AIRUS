import "dotenv/config";
import { database } from "@/server/db";
import { siteSettings } from "@/server/settings";

const db = database();
try {
  const settings = await siteSettings();
  const now = new Date();
  await db.$transaction(async(tx)=>{
    await tx.session.deleteMany({where:{expiresAt:{lte:now}}});
    await tx.resetToken.deleteMany({where:{expiresAt:{lte:now}}});
    await tx.rateLimit.deleteMany({where:{expiresAt:{lte:now}}});
    if (settings.retentionDays>0) {
      const cutoff = new Date(now.getTime()-settings.retentionDays*86_400_000);
      const result = await tx.lead.deleteMany({where:{createdAt:{lt:cutoff}}});
      if (result.count) await tx.auditLog.create({data:{action:"retention",entity:"lead",entityId:String(result.count)}});
    }
  },{timeout:30000});
} finally {
  await db.$disconnect();
}
