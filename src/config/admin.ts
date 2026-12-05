import { z } from "zod";
import { assetPath, directionNames, publicationNames, publicLink, publications, directionKeys, slugSchema } from "@/lib/site";

type Option = { value:string; label:string };
type Reference = "images" | "pdf" | "tentCategories" | "grainCategories" | "newsCategories";
export type AdminField = {
  key:string; label:string; kind?: "area" | "select" | "number" | "date" | "check" | "gallery" | "pairs";
  required?:boolean; options?:Option[]; reference?:Reference; defaultValue?:string | boolean; step?:string;
  limit?:number; help?:string;
};
type Rule = [AdminField, z.ZodType];
const text = (key:string,label:string,max=180,required=false):Rule =>
  [{key,label,required,kind:max > 350 ? "area" : undefined,limit:max}, z.string().trim().min(required?1:0).max(max)];
const select = (key:string,label:string,options:Record<string,string>,defaultValue:string,schema:z.ZodType):Rule =>
  [{key,label,kind:"select",required:true,defaultValue, options:Object.entries(options).map(([value,label])=>({value,label}))},schema];
const ref = (key:string,label:string,reference:Reference,required=false):Rule =>
  [{key,label,kind:"select",reference,required},required ? z.uuid() : z.union([z.literal(""),z.uuid()]).transform((value) => value || null)];
const num = (key:string,label:string,max:number,integer=false):Rule =>
  [{key,label,kind:"number",step:integer ? "1" : "0.01"},z.union([z.literal(""),z.string().regex(integer ? /^\d{1,10}$/ : /^\d{1,12}(?:\.\d{1,2})?$/)]).transform((value)=>value ? Number(value) : null).refine((value)=>value === null || value <= max)];
const date = (key:string,label:string):Rule => [{key,label,kind:"date"},z.union([z.literal(""),z.iso.date()]).transform((value)=>value ? new Date(value + "T00:00:00Z") : null)];
const check = (key:string,label:string,defaultValue=false):Rule => [{key,label,kind:"check",defaultValue},z.boolean()];
const slug:Rule = [{key:"slug",label:"Часть URL",required:true,limit:100,help:"Латинские буквы, цифры и дефисы."},slugSchema];
const title = text("title","Название",200,true);
const status = select("status","Статус",publicationNames,"DRAFT",z.enum(publications));
const description = text("description","Описание",12000);
const cover = ref("coverId","Обложка","images");
const category = (reference:Reference) => ref("categoryId","Категория",reference);
const order:Rule = [{key:"order",label:"Порядок",kind:"number",step:"1",defaultValue:"0"},z.string().regex(/^\d{0,6}$/).transform(Number)];
const gallery:Rule = [{key:"gallery",label:"Фотографии галереи",kind:"gallery",reference:"images"},z.array(z.uuid()).max(24).refine((ids)=>new Set(ids).size===ids.length)];
const specs:Rule = [{key:"specs",label:"Дополнительные технические характеристики",kind:"pairs",help:"Одна характеристика на строку. Отделяйте название от значения знаком |."},
  z.string().max(8000).transform((value)=>value.split(/\r?\n/).filter((line)=>line.trim()).map((line)=>{
    const [name,...parts]=line.split("|");
    return {name:name.trim(),value:parts.join("|").trim()};
  })).pipe(z.array(z.object({name:z.string().min(1).max(100),value:z.string().min(1).max(250)})).max(35))];
const link = (key:string,label:string):Rule => [{key,label,limit:512},publicLink];
const asset = (key:string,label:string):Rule => [{key,label,limit:300,help:"Например, /images/events.webp или ссылка из медиатеки."},assetPath];
const seo = [
  text("seoTitle","SEO Title",185), text("seoDescription","SEO Description",300), asset("seoImage","Изображение для соцсетей"),
];

const customPath = z.string().trim().max(140).regex(/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/, "Для дополнительных страниц используйте путь вида /company-info");
const pagePath: Rule = [{key:"path",label:"URL страницы",required:true,limit:140,help:"Для новых страниц используйте путь вида /company-info."},
  z.string().trim().refine((value)=>customPath.safeParse(value).success || /^\/services\/(events|tents|research|grain)$/.test(value), "Проверьте URL страницы")];

export const entityGroups = {
  pages: {title:"Страницы", one:"страница", model:"page", rules:[title,pagePath,text("description","Вступление",2000),status,...seo], new:true, seo:true},
  services: {title:"Направления", one:"направление", model:"service", rules:[title,text("heading","Главный заголовок",230,true),text("description","Описание направления",1000,true),asset("image","Тематическая фотография"),order,status], new:false, seo:false},
  tents: {title:"Каталог шатров", one:"конструкция", model:"tent", rules:[title,slug,category("tentCategories"),description,cover,gallery,
    num("length","Длина, м",99999),num("width","Ширина, м",99999),num("height","Высота, м",99999),num("area","Площадь, м²",9999999),num("capacity","Вместимость",1000000,true),
    text("material","Материал"),text("color","Цвет"),text("structure","Тип конструкции"),text("equipment","Комплектация",2500),
    text("delivery","Доставка",2500),text("installation","Монтаж",2500),specs,num("price","Цена, ₽",999999999999),text("priceUnit","Единица расчёта",80),check("available","Доступна для аренды",true),order,status,...seo], new:true, seo:true},
  grain: {title:"Каталог зерновых культур", one:"зерновая позиция", model:"grainProduct", rules:[title,slug,category("grainCategories"),description,cover,
    text("grade","Класс"),text("quality","Характеристики качества",2500),text("region","Регион"),
    num("amount","Доступный объём",999999999999),text("unit","Единица измерения",50),
    select("offer","Тип предложения",{BUY:"Закупка",SELL:"Продажа"},"BUY",z.enum(["BUY","SELL"])),
    check("active","Актуальная позиция",true),order,status], new:true, seo:false},
  projects: {title:"Проекты", one:"проект", model:"project", rules:[title,slug,select("direction","Направление",directionNames,"EVENTS",z.enum(directionKeys)),
    text("summary","Краткое описание",500),description,text("tasks","Задачи",5000),text("work","Выполненные работы",5000),
    text("results","Результаты",5000),text("location","Место"),text("customer","Заказчик, если разрешена публикация"),date("date","Дата"),cover,gallery,status,...seo], new:true, seo:true},
  news: {title:"Новости", one:"новость", model:"news", rules:[title,slug,category("newsCategories"),text("summary","Краткое описание",500),description,
    date("publishedAt","Дата публикации (UTC)"),cover,gallery,status,...seo], new:true, seo:true},
  partners: {title:"Партнёры",one:"партнёр",model:"partner",rules:[title,description,link("url","Ссылка"),ref("logoId","Логотип","images"),order,status],new:true,seo:false},
  documents: {title:"Документы",one:"документ",model:"document",rules:[title,description,text("category","Тип документа"),ref("fileId","PDF из медиатеки","pdf",true),order,status],new:true,seo:false},
  tentCategories: {title:"Категории шатров",one:"категория",model:"tentCategory",rules:[title,slug],new:true,seo:false},
  grainCategories: {title:"Категории зерна",one:"категория",model:"grainCategory",rules:[title,slug],new:true,seo:false},
  newsCategories: {title:"Категории новостей",one:"категория",model:"newsCategory",rules:[title,slug],new:true,seo:false},
} as const;
export type EntityGroup = keyof typeof entityGroups;
export const entityGroup = (name:string): EntityGroup | undefined => Object.hasOwn(entityGroups,name) ? name as EntityGroup : undefined;
export function extraLink(kind:EntityGroup) {
  if (kind === "tents") return {href:"tentCategories",label:"Категории шатров"};
  if (kind === "grain") return {href:"grainCategories",label:"Категории зерна"};
  if (kind === "news") return {href:"newsCategories",label:"Категории новостей"};
}
