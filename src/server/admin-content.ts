import { database } from "./db";
import { entityGroups, type EntityGroup, type AdminField } from "@/config/admin";
import { insensitive } from "./public-data";
import { directionSlugs, publicDirectionKeys } from "@/lib/site";
import type { Prisma } from "@/generated/prisma/client";
import type { Publication } from "@/generated/prisma/enums";

export type EntityRow = {
  id?:string; key?:string; title:string; status?:Publication; system?:boolean; path?:string; slug?:string; publishedAt?:Date|null;
  blocks?:{ enabled:boolean; data:unknown }[]; seo?:{ title:string;description:string;image:string } | null;
  images?:{ mediaId:string }[]; specifications?:{ name:string;value:string }[];
  [key:string]:unknown;
};

// Each delegate is selected from the fixed entity configuration. Writes are parsed
// against the matching Zod rules before crossing this boundary.
type ContentDelegate = {
  findMany(args:object):Promise<EntityRow[]>;
  findUnique(args:object):Promise<EntityRow | null>;
  count(args:object):Promise<number>;
  create(args:object):Promise<EntityRow>;
  update(args:object):Promise<EntityRow>;
  delete(args:object):Promise<EntityRow>;
};
export const contentModel = (client: Prisma.TransactionClient, kind:EntityGroup) =>
  client[entityGroups[kind].model] as unknown as ContentDelegate;

function scope(kind:EntityGroup) {
  if (kind === "services") return {key:{in:[...publicDirectionKeys]}};
  if (kind === "projects") return {direction:{in:[...publicDirectionKeys]}};
  if (kind === "pages") return {path:{notIn:["/services/"+directionSlugs.RESEARCH,"/services/"+directionSlugs.GRAIN]}};
  return {};
}

export function rowWhere(kind:EntityGroup,id:string) {
  return kind === "services" ? {key:id} : {id,...scope(kind)};
}

export function isEntityId(kind:EntityGroup,id:string) {
  return kind === "services" ? publicDirectionKeys.some(key=>key===id) : /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
}

export function listWhere(kind:EntityGroup,q:string,status?:Publication) {
  const canStatus = (entityGroups[kind].rules as readonly [AdminField, unknown][]).some(([field]) => field.key === "status");
  return { ...scope(kind), title:insensitive(q), ...(status && canStatus ? {status} : {}) };
}

export function readEntity(kind:EntityGroup,id:string) {
  const includes: Record<string,object|boolean> = {};
  if (entityGroups[kind].seo) includes.seo = true;
  if (kind === "pages") includes.blocks = {orderBy:{order:"asc"}};
  if (kind === "projects" || kind === "news" || kind === "tents") includes.images = {orderBy:{order:"asc"}};
  if (kind === "tents") includes.specifications = {orderBy:{order:"asc"}};
  return contentModel(database(),kind).findUnique({where:rowWhere(kind,id),...(Object.keys(includes).length ? {include:includes} : {})});
}

export async function fieldOptions(fields: AdminField[]) {
  const db = database();
  const refs = new Set(fields.map((field)=>field.reference));
  const [images,pdf,tentCategories,newsCategories] = await Promise.all([
    refs.has("images") ? db.media.findMany({where:{mime:{startsWith:"image/"}},select:{id:true,title:true,public:true},orderBy:{title:"asc"}}) : [],
    refs.has("pdf") ? db.media.findMany({where:{mime:"application/pdf"},select:{id:true,title:true,public:true},orderBy:{title:"asc"}}) : [],
    refs.has("tentCategories") ? db.tentCategory.findMany({orderBy:{title:"asc"}}) : [],
    refs.has("newsCategories") ? db.newsCategory.findMany({orderBy:{title:"asc"}}) : [],
  ]);
  const results = {images,pdf,tentCategories,newsCategories};
  return fields.map((field) => !field.reference ? field : { ...field, options:results[field.reference].map((row)=>({value:row.id,label:row.title + ("public" in row && !row.public ? " (закрытый файл)" : "")})) });
}

export async function assetReferences(tx:Prisma.TransactionClient, input:unknown) {
  const paths = Array.from(new Set(JSON.stringify(input).match(/\/media\/[a-f0-9-]{36}/gi) || []));
  if (!paths.length) return true;
  const count = await tx.media.count({where:{id:{in:paths.map((path)=>path.slice(7))},public:true}});
  return count === paths.length;
}
