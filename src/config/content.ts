import { directionDescriptions, directionNames, directionSlugs, publicDirectionKeys, serviceHeadings, type Block } from "@/lib/site";

export const initialServices = publicDirectionKeys.map((key, order) => ({
  key, order, slug: directionSlugs[key], title: directionNames[key],
  heading: serviceHeadings[key], description: directionDescriptions[key], image: "/images/" + directionSlugs[key] + ".webp",
}));

const aboutText = "АИРУС организует городские праздники, фестивали, выставки и корпоративные события в Оренбурге и области. Мы готовим площадки и сдаём в аренду шатры и палатки для мероприятий.";
const principles: Block = { type: "principles", title: "Принципы работы", items: [
  "Ответственный подход", "Индивидуальная работа с заказчиками", "Ориентация на результат",
  "Деловое партнёрство", "Комплексный подход", "Внимание к требованиям клиента",
] };
const cooperation = "Обсудим ваш проект или предложение о сотрудничестве";
const aboutPageDescription = [
  "АИРУС организует мероприятия в Оренбурге и области: городские праздники, фестивали, выставки и корпоративные встречи. Готовим площадку, устанавливаем шатры и координируем работу команды в день события.",
  "За плечами нашей команды десятки выездных мероприятий. Начинаем с разговора о том, каким вы видите событие: где оно пройдёт, сколько будет гостей и что должно быть готово к их приезду. Подбираем шатры, продумываем зоны для гостей и при необходимости организуем питание — от кофе-брейка до фуршета.",
  "Можно поручить нам подготовку мероприятия целиком или взять шатры в аренду с монтажом. В обоих случаях заранее согласуем объём работ и график, чтобы в день события вы могли заниматься гостями.",
].join("\n\n");

export const initialPages: { path: string; title: string; description: string; blocks?: Block[]; legal?: boolean }[] = [
  { path: "/", title: "АИРУС — организация мероприятий и аренда шатров",
    description: "Организуем мероприятия и сдаём в аренду шатры и палатки в Оренбурге и области.",
    blocks: [
      { type: "hero", title: "АИРУС — организация мероприятий и аренда шатров", text: "Организуем мероприятия и сдаём в аренду шатры и палатки в Оренбурге и области.", image: "/images/hero.webp", buttons: [
        { label: "Наши направления", href: "#directions" }, { label: "Связаться с нами", href: "#contact" },
      ] },
      { type: "directions", title: "Направления деятельности" },
      { type: "intro", title: "О компании", text: aboutText, button: { label: "Подробнее о компании", href: "/about" } },
      principles, { type: "projects" }, { type: "partners" }, { type: "news" }, { type: "form", title: cooperation, variant: "general" },
    ] },
  { path: "/about", title: "О компании", description: aboutPageDescription, blocks: [
    { type: "form", title: cooperation, variant: "partners" },
  ] },
  { path: "/services", title: "Направления деятельности", description: "Организация мероприятий и аренда шатров и палаток.",
    blocks: [{ type: "directions" }, { type: "form", title: cooperation, variant: "general" }] },
  ...initialServices.map(({ key, slug, heading, description }) => ({
    path: "/services/" + slug, title: heading, description,
    blocks: [
      ...(key === "EVENTS" ? [{ type: "list" as const, ordered: true, title: "Как обсудить мероприятие", items: ["Опишите событие и его формат", "Укажите предполагаемые сроки и площадку", "Обсудите условия после ответа компании"] }] : []),
      { type: "projects" as const },
      { type: "form" as const, variant: key === "EVENTS" ? "events" as const : "tents" as const, title: ({
        EVENTS: "Обсудим мероприятие", TENTS: "Запросить аренду",
      })[key] },
    ],
  })),
  { path: "/projects", title: "Реализованные проекты", description: "Портфолио проектов компании «Аирус» по направлениям деятельности." },
  { path: "/news", title: "Новости компании", description: "Публикации и новости компании «Аирус»." },
  { path: "/partners", title: "Сотрудничество", description: "Обсудите партнёрство с компанией «Аирус».",
    blocks: [{ type: "partners" }, { type: "form", title: "Предложить сотрудничество", variant: "partners" }] },
  { path: "/documents", title: "Документы компании", description: "Публичные документы и реквизиты компании «Аирус»." },
  { path: "/contacts", title: "Контакты", description: "Связь с компанией «Аирус», контактные данные и реквизиты.",
    blocks: [{ type: "form", title: cooperation, variant: "general" }] },
  { path: "/privacy", title: "Политика конфиденциальности", description: "Политика конфиденциальности компании «Аирус».", legal: true },
  { path: "/personal-data", title: "Согласие на обработку персональных данных", description: "Условия предоставления согласия компании «Аирус».", legal: true },
];

export const initialCategories = {
  tents: [["marquees","Шатры"],["tents","Палатки"],["awnings","Тенты"],["pavilions","Павильоны"],["temporary","Временные конструкции"],["equipment","Дополнительное оборудование"]],
  grain: [["wheat","Пшеница"],["barley","Ячмень"],["corn","Кукуруза"],["oats","Овёс"],["rye","Рожь"],["other","Другие культуры"]],
};

export const initialDraftBlocks: Record<string, Block[]> = {
  "/about": [
    {type:"text",title:"История компании",text:""},
    {type:"text",title:"Миссия",text:""},
    {type:"list",title:"Ценности",items:[]},
    {type:"cards",title:"Команда",items:[]},
    {type:"gallery",title:"Фотографии",items:[]},
    {type:"button",button:{label:"Документы компании",href:"/documents"}},
  ],
  "/services/events": [
    {type:"list",title:"Категории мероприятий",items:["Городские праздники","Фестивали","Выставки","Культурные мероприятия","Корпоративные мероприятия","Общественные мероприятия"]},
    {type:"list",title:"Возможности",items:["Разработка концепции","Подготовка программы","Организационное сопровождение","Подготовка площадки","Координация подрядчиков","Техническое обеспечение","Монтаж временных конструкций"]},
    {type:"list",title:"Этапы сотрудничества",ordered:true,items:["Получение заявки","Обсуждение задачи","Подготовка предложения","Согласование условий","Организация мероприятия","Завершение проекта"]},
  ],
  "/services/tents": [
    {type:"text",title:"Доставка",text:""},
    {type:"text",title:"Монтаж и демонтаж",text:""},
  ],
  "/services/research": [
    {type:"list",title:"Виды исследований",items:["Массовые опросы","Анкетирование","Исследования общественного мнения","Полевые исследования","Исследования удовлетворённости","Маркетинговые исследования"]},
    {type:"list",title:"Этапы исследований",ordered:true,items:["Определение задачи","Подготовка методологии","Разработка анкеты","Организация сбора данных","Обработка информации","Анализ результатов","Подготовка отчёта"]},
    {type:"text",title:"Методы сбора информации",text:""},
    {type:"text",title:"Обработка результатов",text:""},
    {type:"text",title:"Аналитическая отчётность",text:""},
  ],
  "/services/grain": [
    {type:"text",title:"Закупка зерна",text:""},
    {type:"text",title:"Продажа зерна",text:""},
    {type:"text",title:"Организация поставок",text:""},
  ],
};
