import { z } from "zod";
import { categoryKeys, statusKeys } from "@/lib/site";
import { insensitive } from "./public-data";
import type { Prisma } from "@/generated/prisma/client";

type Search = Record<string, string | string[] | undefined>;
export function crmFilter(search: Search) {
  const get = (name:string) => typeof search[name] === "string" ? search[name].trim().slice(0,200) : "";
  const q = get("q");
  const category = categoryKeys.find((key) => key === get("category"));
  const status = statusKeys.find((key) => key === get("status"));
  const start = z.iso.date().safeParse(get("from"));
  const end = z.iso.date().safeParse(get("to"));
  const createdAt = {
    gte: start.success ? new Date(start.data + "T00:00:00Z") : undefined,
    lt: end.success ? new Date(new Date(end.data + "T00:00:00Z").getTime() + 86_400_000) : undefined,
  };
  const named = insensitive(q);
  const number = /^\d{1,9}$/.test(q) ? Number(q) : undefined;
  const where: Prisma.LeadWhereInput = {
    category,status,createdAt,
    OR:named ? [{name:named},{organization:named},{email:named},{phone:named}, ...(number === undefined ? [] : [{number}])] : undefined,
  };
  return { where, get };
}

export function spreadsheetCell(value: string) {
  return /^[\s\u0000-\u0020]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
}

export function csvCell(value: string | number) {
  return '"' + spreadsheetCell(String(value)).replace(/"/g, '""') + '"';
}
