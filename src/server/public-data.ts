import { cache } from "react";
import { unstable_cache } from "next/cache";
import { database } from "./db";
import { publicDirectionKeys, slugSchema } from "@/lib/site";
import type { Direction } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

export const CONTENT_TAG = "airus-content";
export const directions = unstable_cache(
  () => database().service.findMany({ where: { status: "PUBLISHED", key: { in: [...publicDirectionKeys] } }, orderBy: { order: "asc" } }),
  [CONTENT_TAG, "directions"], { tags: [CONTENT_TAG], revalidate: 120 },
);
const fullPage = { blocks: { where: { enabled: true }, orderBy: { order: "asc" } }, seo: true } satisfies Prisma.PageInclude;
export const pageByPath = cache((path: string) => database().page.findUnique({ where: { path }, include: fullPage }));
const mediaOrder = { include: { media: true }, orderBy: { order: "asc" } } as const;
export const tentBySlug = cache((slug: string) => database().tent.findUnique({ where: { slug, status: "PUBLISHED" },
  include: { cover: true, category: true, seo: true, images: mediaOrder, specifications: { orderBy: { order: "asc" } } },
}));
export const projectBySlug = cache((slug: string) => database().project.findUnique({ where: { slug, status: "PUBLISHED", direction: { in: [...publicDirectionKeys] } },
  include: { cover: true, seo: true, images: mediaOrder },
}));
export const liveNews = (): Prisma.NewsWhereInput => ({ status: "PUBLISHED", publishedAt: { lte: new Date() } });
export const newsBySlug = cache((slug: string) => database().news.findFirst({ where: { slug, ...liveNews() },
  include: { cover: true, category: true, seo: true, images: mediaOrder },
}));
export const parseDirection = (value: string) => publicDirectionKeys.find((key) => key === value);
export const queryValue = (search: Record<string, string | string[] | undefined>, name: string) =>
  typeof search[name] === "string" ? search[name].trim().slice(0, 160) : "";

const published = "PUBLISHED" as const;
export function projectList(direction?: Direction, limit = 24, ids?: string[]) {
  return database().project.findMany({
    where: { direction: { in: publicDirectionKeys.filter(key => !direction || key === direction) }, status: published, id: ids?.length ? { in: ids } : undefined }, include: { cover: true }, take: limit,
    orderBy: [{ date: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  });
}
export function newsList(limit = 3, ids?: string[]) {
  return database().news.findMany({
    where: { ...liveNews(), id: ids?.length ? { in: ids } : undefined }, include: { cover: true, category: true }, take: limit, orderBy: { publishedAt: "desc" },
  });
}
export function partners() {
  return database().partner.findMany({ where: { status: published }, include: { logo: true }, orderBy: { order: "asc" } });
}

export function pageNumber(value: string) {
  return /^[1-9]\d{0,3}$/.test(value) ? Number(value) : 1;
}

export const safeSlug = (value: string) => slugSchema.safeParse(value).success ? value : undefined;
const number = (value: string, integer = false) => {
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) return undefined;
  const parsed = Number(value);
  return !integer || (Number.isInteger(parsed) && parsed <= 2_147_483_647) ? parsed : undefined;
};
export const insensitive = (value: string) => value ? { contains: value.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const } : undefined;

export function tentFilter(search: Record<string, string | string[] | undefined>): { where: Prisma.TentWhereInput; orderBy: Prisma.TentOrderByWithRelationInput[] } {
  const get = (name: string) => queryValue(search, name);
  const category = safeSlug(get("category"));
  const price = number(get("price"));
  const available = get("available");
  const orderBy: Prisma.TentOrderByWithRelationInput[] = get("sort") === "price" ? [{ price: { sort: "asc", nulls: "last" } }, { title: "asc" }]
    : get("sort") === "area" ? [{ area: { sort: "desc", nulls: "last" } }, { title: "asc" }]
    : [{ order: "asc" }, { title: "asc" }];
  const where: Prisma.TentWhereInput = {
    status: published, title: insensitive(get("q")),
    category: category ? { slug: category } : undefined,
    area: { gte: number(get("area")) }, width: { gte: number(get("width")) }, length: { gte: number(get("length")) },
    capacity: { gte: number(get("capacity"), true) },
    price: price === undefined ? undefined : { lte: price },
    available: available === "yes" ? true : available === "no" ? false : undefined,
  };
  return { where, orderBy };
}

export function mediaSource(media: { id: string; alt: string; public: boolean } | null) {
  return media?.public ? { src: "/media/" + media.id, alt: media.alt } : null;
}
