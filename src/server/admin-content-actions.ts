"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import { entityGroup, entityGroups, type AdminField } from "@/config/admin";
import { pageBlocksSchema, reservedPaths, settingsSchema } from "@/lib/site";
import { assetReferences, contentModel, isEntityId, rowWhere } from "./admin-content";
import { requireUser } from "./auth";
import { database } from "./db";
import { CONTENT_TAG } from "./public-data";
import { Prisma } from "@/generated/prisma/client";

const protectedPaths = new Set(["/admin","/api","/media","/_next","/favicon.ico","/robots.txt","/sitemap.xml"]);
const resultUrl = (base:string,id:string,error:string) => base + "/" + (id || "new") + "?error=" + encodeURIComponent(error);
class InvalidContent extends Error {}

function valueFor(field:AdminField, form:FormData) {
  if (field.kind === "check") return form.has(field.key);
  if (field.kind === "gallery") return form.getAll(field.key).filter(Boolean);
  return String(form.get(field.key) || "");
}

export async function saveContent(group:string,id:string,form:FormData) {
  const user = await requireUser("content");
  const kind = entityGroup(group);
  if (!kind || (id && !isEntityId(kind,id)) || (!id && !entityGroups[kind].new)) redirect("/admin");
  const config = entityGroups[kind];
  const base = "/admin/manage/" + kind;
  const data:Record<string,unknown> = {};
  for (const [field,rule] of config.rules as readonly [AdminField,z.ZodType][]) {
    const parsed = rule.safeParse(valueFor(field,form));
    if (!parsed.success) redirect(resultUrl(base,id,"Проверьте поле «" + field.label + "»."));
    data[field.key] = parsed.data;
  }
  const db = database();
  let savedId: string;
  try {
    savedId = await db.$transaction(async (tx) => {
      const delegate = contentModel(tx,kind);
      const current = id ? await delegate.findUnique({where:rowWhere(kind,id)}) : null;
      if (id && !current) throw new InvalidContent("Запись не найдена.");
      const { gallery, specs, seoTitle, seoDescription, seoImage, ...values } = data;
      if (kind === "pages") {
        const path = String(values.path);
        if (current?.system && current.path !== path) throw new InvalidContent("Адрес системной страницы закреплён.");
        if (!current?.system && (reservedPaths.has(path) || protectedPaths.has(path))) throw new InvalidContent("Этот URL зарезервирован.");
        if (path === "/" && values.status !== "PUBLISHED") throw new InvalidContent("Главная страница должна быть опубликована. Отдельные блоки можно выключить.");
        let payload:unknown;
        try { payload = JSON.parse(String(form.get("blocks") || "[]")); } catch { throw new InvalidContent("Проверьте блоки страницы."); }
        const parsed = pageBlocksSchema.safeParse(payload);
        if (!parsed.success) throw new InvalidContent("Проверьте блок №" + (Number(parsed.error.issues[0]?.path[0] ?? 0) + 1) + " и заполните обязательные поля.");
        if (path === "/" && parsed.data.filter(({enabled,block})=>enabled && block.type==="hero").length > 1) throw new InvalidContent("Оставьте один включённый главный экран.");
        if (["/privacy","/personal-data"].includes(path)) {
          if (values.status === "PUBLISHED" && !parsed.data.some(({enabled,block})=>enabled && block.type==="text" && block.text)) throw new InvalidContent("Добавьте текст юридического документа.");
          const settings = await tx.siteSettings.findUnique({where:{id:1}});
          if (settings) await tx.siteSettings.update({where:{id:1},data:{data:{...settingsSchema.parse(settings.data),legalApproved:false}}});
        }
        if (values.status === "PUBLISHED" && !await assetReferences(tx,parsed.data.filter((item)=>item.enabled))) throw new InvalidContent("Сделайте используемые файлы доступными в медиатеке перед публикацией.");
        if (id) await tx.pageBlock.deleteMany({where:{pageId:id}});
        values.blocks = {create:parsed.data.map(({enabled,block},order)=>({enabled,order,type:block.type,data:block}))};
      }
      if (kind === "news" && values.status === "PUBLISHED" && !values.publishedAt) values.publishedAt = new Date();
      const mediaIds = [...new Set([values.coverId,values.logoId,values.fileId,...(Array.isArray(gallery) ? gallery : [])].filter((value):value is string=>typeof value==="string" && !!value))];
      if (mediaIds.length) {
        const media = await tx.media.findMany({where:{id:{in:mediaIds}}});
        if (media.length !== mediaIds.length || media.some((file)=>kind === "documents" ? file.mime !== "application/pdf" : !file.mime.startsWith("image/"))) throw new InvalidContent("Выберите файлы подходящего формата из медиатеки.");
        if (values.status === "PUBLISHED" && media.some((file)=>!file.public)) throw new InvalidContent("Откройте доступ к выбранным файлам перед публикацией.");
      }
      if (values.status === "PUBLISHED" && !await assetReferences(tx,[values.image,seoImage])) throw new InvalidContent("Выберите публичное изображение.");
      if (Array.isArray(gallery)) {
        if (id && kind === "tents") await tx.tentImage.deleteMany({where:{tentId:id}});
        if (id && kind === "projects") await tx.projectImage.deleteMany({where:{projectId:id}});
        if (id && kind === "news") await tx.newsImage.deleteMany({where:{newsId:id}});
        values.images = {create:gallery.map((mediaId,order)=>({mediaId,order}))};
      }
      if (Array.isArray(specs)) {
        if (id) await tx.tentSpecification.deleteMany({where:{tentId:id}});
        values.specifications = {create:specs.map(({name,value},order)=>({name,value,order}))};
      }
      if (config.seo) {
        const seo = {title:seoTitle,description:seoDescription,image:seoImage};
        values.seo = current ? {upsert:{create:seo,update:seo}} : {create:seo};
      }
      const row = current ? await delegate.update({ where:rowWhere(kind,id), data:values }) : await delegate.create({data:values});
      const recordId = row.id || row.key!;
      await tx.auditLog.create({data:{userId:user.id,action:current ? "update" : "create",entity:kind,entityId:recordId}});
      return recordId;
    }, {isolationLevel:Prisma.TransactionIsolationLevel.Serializable, timeout:15000});
  } catch (error) {
    const message = error instanceof InvalidContent ? error.message
      : error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002" ? "Этот URL уже занят."
      : error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" ? "Запись обновлялась одновременно. Повторите сохранение."
      : "Изменения не сохранены. Проверьте поля и выбранные файлы.";
    redirect(resultUrl(base,id,message));
  }
  updateTag(CONTENT_TAG);
  redirect(base + "/" + savedId + "?saved=1");
}

export async function deleteContent(group:string,id:string,form:FormData) {
  const user = await requireUser("content");
  const kind = entityGroup(group);
  if (!kind || !isEntityId(kind,id)) redirect("/admin");
  const base = "/admin/manage/" + kind;
  if (form.get("confirm") !== "yes") redirect(resultUrl(base,id,"Подтвердите удаление."));
  try {
    await database().$transaction(async (tx) => {
      const delegate = contentModel(tx,kind);
      const row = await delegate.findUnique({where:rowWhere(kind,id)});
      if (!row || row.system || kind === "services" || row.status === "PUBLISHED") throw new InvalidContent("Опубликованные и системные записи защищены от удаления.");
      const linked = kind === "tentCategories" ? await tx.tent.count({where:{categoryId:id}})
        : kind === "grainCategories" ? await tx.grainProduct.count({where:{categoryId:id}})
        : kind === "newsCategories" ? await tx.news.count({where:{categoryId:id}}) : 0;
      if (linked) throw new InvalidContent("В категории есть позиции. Сначала перенесите их.");
      await delegate.delete({where:rowWhere(kind,id)});
      await tx.auditLog.create({data:{userId:user.id,action:"delete",entity:kind,entityId:id}});
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  } catch (error) {
    redirect(resultUrl(base,id,error instanceof InvalidContent ? error.message : "Удаление не выполнено."));
  }
  updateTag(CONTENT_TAG);
  redirect(base + "?deleted=1");
}

export async function copyTent(id:string) {
  const user = await requireUser("content");
  if (!z.uuid().safeParse(id).success) redirect("/admin/manage/tents");
  const db = database();
  const copy = await db.$transaction(async (tx) => {
    const row = await tx.tent.findUnique({where:{id},include:{images:true,specifications:true,seo:true}});
    if (!row) return null;
    const {images,specifications,seo,...values} = row;
    const slug = values.slug.slice(0,83) + "-copy-" + crypto.randomUUID().slice(0,8);
    const result = await tx.tent.create({data:{
      ...values,id:undefined,createdAt:undefined,updatedAt:undefined,slug,title:values.title.slice(0,185) + " (копия)",status:"DRAFT",
      images:{create:images.map(({mediaId,order})=>({mediaId,order}))},
      specifications:{create:specifications.map(({name,value,order})=>({name,value,order}))},
      seo:seo ? {create:{title:seo.title,description:seo.description,image:seo.image}} : undefined,
    }});
    await tx.auditLog.create({data:{userId:user.id,action:"copy",entity:"tents",entityId:result.id}});
    return result;
  });
  redirect("/admin/manage/tents" + (copy ? "/" + copy.id + "?saved=1" : ""));
}
