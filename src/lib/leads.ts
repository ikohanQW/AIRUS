import { z } from "zod";
import { categoryKeys, detailFields, utmKeys, variants, variantsCategories } from "@/config/lead-fields";

const tidy = (max: number) => z.string().trim().max(max);
const email = tidy(200).refine((value) => !value || z.email().safeParse(value).success, "Укажите корректную электронную почту");
const phone = tidy(35).refine((value) => !value || /^[+\d\s().-]+$/.test(value) && value.replace(/\D/g, "").length >= 7, "Укажите корректный телефон");
const date = z.iso.date();
const detailValue = z.record(z.string().max(40), tidy(500));

export const inputLead = z.object({
  submissionId: z.uuid(),
  variant: z.enum(variants),
  source: z.string().max(220).regex(/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/),
  category: z.enum(categoryKeys),
  name: tidy(120).min(2, "Укажите имя"),
  organization: tidy(200),
  phone, email,
  message: tidy(5000),
  consent: z.literal(true, { error: "Подтвердите согласие на обработку данных" }),
  consentVersion: tidy(1000).min(1),
  honeypot: z.literal(""),
  details: detailValue,
  utm: z.partialRecord(z.enum(utmKeys), tidy(180)),
}).superRefine((value, ctx) => {
  const error = (path: string[], message: string) => ctx.addIssue({ code: "custom", path, message });
  if (!value.phone && !value.email) error(["phone"], "Укажите телефон или электронную почту");
  if (!(variantsCategories[value.variant] as readonly string[]).includes(value.category)) error(["category"], "Проверьте направление");
  const fields = detailFields[value.variant];
  for (const [key, detail] of Object.entries(value.details)) {
    if ((value.variant === "tents" && key === "tent") || (value.variant === "grain" && key === "grain")) {
      if (detail && !/^[a-z0-9-]{1,100}$/.test(detail)) error(["details",key], "Выберите позицию каталога");
      continue;
    }
    const field = fields.find(({ name }) => name === key);
    if (!field) { error(["details",key], "Неизвестный параметр"); continue; }
    if (!detail) continue;
    if (field.kind === "date" && !date.safeParse(detail).success) error(["details",key], "Укажите корректную дату");
    if (field.kind === "number") {
      const minimum = key === "budget" ? 0 : field.step ? Number(field.step) : 1;
      const format = field.step ? /^\d+(?:\.\d{1,2})?$/ : /^\d+$/;
      if (!format.test(detail) || Number(detail) < minimum || Number(detail) > field.max!) error(["details",key], "Проверьте числовое значение");
    }
    if (field.kind === "choice" && !["Да","Нет"].includes(detail)) error(["details",key], "Выберите Да или Нет");
  }
  if (value.variant === "tents") {
    if (value.source === "/services/tents" && !value.details.tent) error(["details","tent"], "Выберите палатку из списка");
    const { startDate, endDate } = value.details;
    if ((startDate && !endDate) || (!startDate && endDate) || (startDate && endDate && startDate > endDate)) {
      error(["details","endDate"], "Укажите обе даты. Окончание аренды должно быть не раньше начала");
    }
  }
});
export type LeadInput = z.infer<typeof inputLead>;
