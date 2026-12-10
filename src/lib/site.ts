import { z } from "zod";
import { categoryNames } from "@/config/lead-fields";

export { categoryKeys, categoryNames } from "@/config/lead-fields";

export const directionKeys = ["EVENTS", "TENTS", "RESEARCH", "GRAIN"] as const;
export const publicDirectionKeys = ["EVENTS", "TENTS"] as const;
export const statusKeys = ["NEW", "PROCESSING", "WAITING", "NEGOTIATION", "COMPLETED", "REJECTED", "ARCHIVED"] as const;
export const publications = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

export const directionNames = { EVENTS: categoryNames.EVENTS, TENTS: categoryNames.TENTS, RESEARCH: categoryNames.RESEARCH, GRAIN: "Трейдинг зерна" };
export const statusNames = { NEW: "Новая", PROCESSING: "В обработке", WAITING: "Ожидает ответа", NEGOTIATION: "Согласование", COMPLETED: "Завершена", REJECTED: "Отклонена", ARCHIVED: "Архивная" };
export const publicationNames = { DRAFT: "Черновик", PUBLISHED: "Опубликовано", ARCHIVED: "В архиве" };
export const directionSlugs = { EVENTS: "events", TENTS: "tents", RESEARCH: "research", GRAIN: "grain" };
export const directionDescriptions = {
  EVENTS: "Городские праздники, фестивали, выставки и деловые события.",
  TENTS: "Тентовые конструкции для городских, выставочных и корпоративных площадок.",
  RESEARCH: "Опросы, полевые исследования и анализ общественного мнения.",
  GRAIN: "Закупка, реализация и партнёрство на рынке зерновых культур.",
};
export const serviceHeadings = {
  EVENTS: "Организация городских и массовых мероприятий", TENTS: "Аренда шатров и палаток",
  RESEARCH: "Социологические исследования и изучение общественного мнения",
  GRAIN: "Торговля зерновыми культурами и деловое сотрудничество",
};

export const reservedPaths = new Set(["/","/about","/services","/services/events","/services/tents","/services/research","/services/grain","/projects","/news","/partners","/documents","/contacts","/privacy","/personal-data"]);
export const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "URL должен содержать латинские буквы, цифры и дефисы").max(100);
export const publicLink = z.string().max(512).refine((value) => {
  if (!value) return true;
  if (/^\/(?![\/\\])[^\\\s]*$/.test(value) || /^#[\w-]+$/.test(value)) return true;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}, "Используйте внутренний путь или HTTPS-ссылку");
export const assetPath = z.string().max(300).refine((value) => !value || /^\/(?:images\/[a-z\d][a-z\d./-]*|media\/[a-f\d-]{36})$/i.test(value) && !value.includes(".."), "Выберите локальный файл");
export const navigationItem = z.object({ label: z.string().trim().min(1).max(65), href: publicLink.refine(Boolean) });
const hexColor = z.string().regex(/^#[\da-f]{6}$/i);
const emailAddress = z.union([z.literal(""), z.email().max(200)]);
const mapEmbedLink = z.string().max(1000).refine((value)=>{
  if (!value) return true;
  try {
    const url = new URL(value);
    return ["https://yandex.ru","https://yandex.com"].includes(url.origin) && /^\/map-widget\/v1\/?$/.test(url.pathname);
  } catch { return false; }
});

const settingText = z.string().trim().max(1000);
export const settingsSchema = z.object({
  name: settingText.default("Аирус"),
  wordmark: settingText.default("АИРУС"),
  slogan: settingText.default("Организация мероприятий и аренда шатров"),
  logo: assetPath.default(""), logoLight: assetPath.default(""), favicon: assetPath.default(""),
  ink: hexColor.default("#10233f"), accent: hexColor.default("#2458a6"),
  phone: z.union([z.literal(""), z.string().regex(/^[+\d\s().-]{5,35}$/)]).default(""),
  email: emailAddress.default(""), legalName: settingText.default(""),
  inn: settingText.default(""), kpp: settingText.default(""), ogrn: settingText.default(""),
  legalAddress: settingText.default(""), address: settingText.default(""), hours: settingText.default(""),
  mapUrl: publicLink.default(""), mapEmbedUrl: mapEmbedLink.default(""), companyCard: assetPath.default(""),
  social: z.array(navigationItem).max(16).default([]),
  navigation: z.array(navigationItem).max(12).default([
    {label:"Главная", href:"/"}, {label:"О компании", href:"/about"}, {label:"Направления", href:"/services"},
    {label:"Проекты", href:"/projects"}, {label:"Новости", href:"/news"}, {label:"Контакты", href:"/contacts"},
  ]),
  footer: z.array(navigationItem).max(16).default([
    {label:"О компании", href:"/about"}, {label:"Проекты", href:"/projects"}, {label:"Новости", href:"/news"},
    {label:"Сотрудничество", href:"/partners"}, {label:"Документы", href:"/documents"}, {label:"Контакты", href:"/contacts"},
  ]),
  seoDescription: settingText.default("Аирус — организация мероприятий и аренда шатров и палаток в Оренбурге и области."),
  ogImage: assetPath.default("/images/hero.webp"),
  googleVerification: settingText.default(""), yandexVerification: settingText.default(""),
  legalApproved: z.boolean().default(false), consentVersion: settingText.default(""),
  retentionDays: z.number().int().min(0).max(3650).default(0),
  emailNotifications: z.boolean().default(false), telegramNotifications: z.boolean().default(false),
  metrikaId: z.string().regex(/^(|[1-9]\d{0,14})$/).default(""),
  gaId: z.string().regex(/^(|G-[A-Z0-9]{4,20})$/).default(""),
});
export type SiteSettings = z.infer<typeof settingsSchema>;

const text = z.string().trim().max(12000);
const blockHeading = z.string().trim().max(250);
const card = z.object({ title: blockHeading, text, image: assetPath.optional(), href: publicLink.optional() });
const button = z.object({ label: blockHeading, href: publicLink.refine(Boolean) });
const standard = { title: blockHeading.optional() };

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hero"), title: blockHeading.min(1), text, image: assetPath, buttons: z.array(button).max(3) }),
  z.object({ type: z.literal("directions"), ...standard }),
  z.object({ type: z.literal("intro"), title: blockHeading, text, button: button.optional() }),
  z.object({ type: z.literal("principles"), ...standard, items: z.array(blockHeading).max(16) }),
  z.object({ type: z.literal("projects"), ...standard, limit: z.number().int().min(1).max(12).optional(), ids: z.array(z.uuid()).max(12).optional() }),
  z.object({ type: z.literal("news"), ...standard, ids: z.array(z.uuid()).max(3).optional() }),
  z.object({ type: z.literal("partners"), ...standard }),
  z.object({ type: z.literal("heading"), title: blockHeading.min(1) }),
  z.object({ type: z.literal("text"), ...standard, text }),
  z.object({ type: z.literal("image"), ...standard, image: assetPath.refine(Boolean), alt: blockHeading }),
  z.object({ type: z.literal("gallery"), ...standard, items: z.array(z.object({ image: assetPath.refine(Boolean), alt: blockHeading })).max(24) }),
  z.object({ type: z.literal("list"), ...standard, ordered: z.boolean().optional(), items: z.array(text).max(30) }),
  z.object({ type: z.literal("cards"), ...standard, items: z.array(card).max(24) }),
  z.object({ type: z.literal("table"), ...standard, headers: z.array(blockHeading).min(1).max(8), rows: z.array(z.array(blockHeading).max(8)).max(35) }),
  z.object({ type: z.literal("button"), button }),
  z.object({ type: z.literal("faq"), ...standard, items: z.array(z.object({ question: blockHeading, answer: text })).max(20) }),
  z.object({ type: z.literal("form"), ...standard, variant: z.enum(["general","events","tents","research","grain","partners"]).default("general") }),
]);
export const pageBlocksSchema = z.array(z.object({ enabled: z.boolean(), block: blockSchema })).max(55);
export type Block = z.infer<typeof blockSchema>;
export type EditableBlock = z.infer<typeof pageBlocksSchema>[number];

export const publicOrigin = () => process.env.SITE_URL || "http://localhost:3000";
export const dateFormatted = (date: Date) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
export const dateInput = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";
export const tel = (phone: string) => "tel:" + phone.replace(/[^+\d]/g, "");
