import type { LeadInput } from "@/lib/leads";
import { database } from "./db";
import { activeConsentVersion, siteSettings } from "./settings";
import type { DeliveryChannel } from "@/generated/prisma/enums";
import { Prisma } from "@/generated/prisma/client";

export class LeadSubmissionError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

export async function saveLead(input: LeadInput) {
  const db = database();
  const [consentVersion, settings] = await Promise.all([activeConsentVersion(), siteSettings()]);
  if (!consentVersion) throw new LeadSubmissionError("Приём заявок временно недоступен.", 503);
  if (consentVersion !== input.consentVersion) throw new LeadSubmissionError("Текст согласия обновился. Обновите страницу и примите согласие заново.", 409);

  const details = Object.fromEntries(Object.entries(input.details).filter(([, value]) => value));
  if (details.tent) {
    const tent = await db.tent.findUnique({ where: { slug: details.tent, status: "PUBLISHED" }, select: { title: true } });
    if (!tent) throw new LeadSubmissionError("Конструкция снята с публикации. Выберите другую позицию.");
    details.tent = tent.title;
  }
  if (details.grain) {
    const grain = await db.grainProduct.findUnique({ where: { slug: details.grain, status: "PUBLISHED", active: true }, select: { title: true } });
    if (!grain) throw new LeadSubmissionError("Предложение снято с публикации. Выберите другую позицию.");
    details.grain = grain.title;
  }

  const channels: DeliveryChannel[] = [];
  if (settings.emailNotifications && process.env.SMTP_HOST && process.env.SMTP_TO && process.env.SMTP_FROM) channels.push("EMAIL");
  if (settings.telegramNotifications && process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) channels.push("TELEGRAM");
  const consentAt = new Date();
  try {
    return await db.lead.create({ data: {
      id: input.submissionId, source: input.source, category: input.category,
      name: input.name, organization: input.organization, phone: input.phone, email: input.email,
      message: input.message, details, utm: input.utm, consentVersion, consentAt,
      history: { create: { next: "NEW" } },
      notification: { create: { deliveries: { create: channels.map((channel) => ({ channel })) } } },
    }, select: { number: true } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const existing = await db.lead.findUnique({ where: { id: input.submissionId }, select: { number: true, email: true, phone: true } });
      if (existing && existing.email === input.email && existing.phone === input.phone) return { number: existing.number };
    }
    throw error;
  }
}
