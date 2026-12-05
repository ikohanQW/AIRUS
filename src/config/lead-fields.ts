export const categoryKeys = ["GENERAL", "EVENTS", "TENTS", "RESEARCH", "GRAIN_BUY", "GRAIN_SELL", "PARTNERSHIP"] as const;
export const categoryNames = {
  GENERAL: "Общая заявка", EVENTS: "Организация мероприятий", TENTS: "Аренда шатров и палаток",
  RESEARCH: "Социологические исследования", GRAIN_BUY: "Купить зерно", GRAIN_SELL: "Продать зерно", PARTNERSHIP: "Сотрудничество",
};
export const variants = ["general","events","tents","research","grain","partners"] as const;
export type Variant = typeof variants[number];
export const variantsCategories = {
  general: ["GENERAL","EVENTS","TENTS","PARTNERSHIP"], events: ["EVENTS"], tents: ["TENTS"], research: ["RESEARCH"],
  grain: ["GRAIN_BUY","GRAIN_SELL","PARTNERSHIP"], partners: ["PARTNERSHIP"],
} as const;
export const utmKeys = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"] as const;
export type DetailField = { name: string; label: string; kind?: "date" | "number" | "choice"; step?: string; max?: number };
export const detailFields: Record<Variant, DetailField[]> = {
  general: [],
  events: [
    {name:"eventType", label:"Тип мероприятия"}, {name:"eventDate",label:"Предполагаемая дата",kind:"date"},
    {name:"location",label:"Место проведения"}, {name:"participants",label:"Количество участников",kind:"number",max:1_000_000},
    {name:"budget",label:"Ориентировочный бюджет, ₽",kind:"number",step:"0.01",max:1_000_000_000},
  ],
  tents: [
    {name:"quantity",label:"Количество конструкций",kind:"number",max:10_000},
    {name:"startDate",label:"Начало аренды",kind:"date"}, {name:"endDate",label:"Окончание аренды",kind:"date"},
    {name:"location",label:"Место установки"}, {name:"delivery",label:"Нужна доставка",kind:"choice"},
    {name:"installation",label:"Нужен монтаж",kind:"choice"},
  ],
  research: [
    {name:"goal",label:"Цель исследования"}, {name:"territory",label:"Территория исследования"},
    {name:"audience",label:"Целевая аудитория"}, {name:"sample",label:"Объём выборки",kind:"number",max:1_000_000},
    {name:"deadline",label:"Желаемые сроки"},
  ],
  grain: [
    {name:"culture",label:"Вид зерновой культуры"}, {name:"volume",label:"Объём, т",kind:"number",step:"0.01",max:1_000_000_000},
    {name:"region",label:"Регион"}, {name:"quality",label:"Характеристики качества"}, {name:"deadline",label:"Желаемые сроки"},
  ],
  partners: [],
};
export const leadFieldLabels = Object.fromEntries([...Object.values(detailFields).flat().map(({name,label}) => [name,label]), ["tent","Конструкция"], ["grain","Позиция каталога"]]);
export const submitLabels = { general:"Отправить заявку", events:"Обсудить мероприятие", tents:"Отправить заявку на аренду", research:"Обсудить исследование", grain:"Отправить предложение", partners:"Отправить предложение" };
