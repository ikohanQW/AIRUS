import "dotenv/config";
import { database } from "@/server/db";
import { siteSettings } from "@/server/settings";
import { categoryNames, publicOrigin } from "@/lib/site";
import { sendMail } from "@/server/mail";

const db = database();
const maxAttempts = 6;
try {
  const settings = await siteSettings();
  const available = [
    ...(settings.emailNotifications && process.env.SMTP_HOST && process.env.SMTP_TO && process.env.SMTP_FROM ? ["EMAIL" as const] : []),
    ...(settings.telegramNotifications && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID ? ["TELEGRAM" as const] : []),
  ];
  const now = new Date();
  const queue = await db.notificationDelivery.findMany({
    where:{channel:{in:available},deliveredAt:null,nextAttempt:{lte:now},attempts:{lt:maxAttempts}},
    include:{notification:{include:{lead:{select:{id:true,number:true,category:true}}}}},orderBy:{nextAttempt:"asc"},take:40,
  });
  for (const delivery of queue) {
    const lease = new Date(Date.now()+4*60_000);
    const claim = await db.notificationDelivery.updateMany({
      where:{id:delivery.id,deliveredAt:null,nextAttempt:{lte:now},attempts:delivery.attempts},
      data:{nextAttempt:lease},
    });
    if (!claim.count) continue;
    const {lead} = delivery.notification;
    const text = "Заявка №" + lead.number + "\n" + categoryNames[lead.category] + "\n" + new URL("/admin/leads/"+lead.id,publicOrigin()).href;
    try {
      if (delivery.channel==="EMAIL") {
        await sendMail(process.env.SMTP_TO!, "Новая заявка №" + lead.number + " — Аирус", text);
      } else {
        const response = await fetch("https://api.telegram.org/bot" + process.env.TELEGRAM_BOT_TOKEN + "/sendMessage",{
          method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(15000),
          body:JSON.stringify({chat_id:process.env.TELEGRAM_CHAT_ID,text,link_preview_options:{is_disabled:true}}),
        });
        if (!response.ok || !(await response.json()).ok) throw new Error("Telegram response");
      }
      await db.notificationDelivery.updateMany({where:{id:delivery.id,nextAttempt:lease},data:{deliveredAt:new Date(),lastError:null,attempts:{increment:1}}});
    } catch {
      const nextAttempt = new Date(Date.now()+2**(delivery.attempts+1)*60_000);
      await db.notificationDelivery.updateMany({where:{id:delivery.id,nextAttempt:lease},data:{nextAttempt,attempts:{increment:1},lastError:"Ошибка доставки"}});
    }
  }
} finally {
  await db.$disconnect();
}
