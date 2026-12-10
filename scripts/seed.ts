import "dotenv/config";
import { database } from "@/server/db";
import { permissions, roleRules } from "@/server/access";
import { initialCategories, initialDraftBlocks, initialPages, initialServices } from "@/config/content";
import { initialTents } from "@/config/tent-catalog";
import { settingsSchema } from "@/lib/site";
import { seedPublicContent } from "./seed-public-content";

const db = database();
try {
  await db.$transaction(async (tx) => {
    await seedPublicContent(tx);
    for (const key of permissions) await tx.permission.upsert({ where: { key }, create: { key }, update: {} });
    for (const [key, role] of Object.entries(roleRules)) {
      await tx.role.upsert({ where: { key }, create: { key, label: role.label, permissions: { connect: role.permissions.map((key) => ({ key })) } }, update: {} });
    }
    await tx.siteSettings.upsert({ where: { id: 1 }, create: { data: settingsSchema.parse({}) }, update: {} });
    for (const { path, title, description, blocks, legal } of initialPages) {
      await tx.page.upsert({ where: { path }, update: {}, create: {
        path, title, description, system: true, status: legal ? "DRAFT" : "PUBLISHED",
        blocks: { create: [
          ...(blocks || []).map((block,order)=>({type:block.type,data:block,order})),
          ...(initialDraftBlocks[path] || []).map((block,order)=>({type:block.type,data:block,order:100+order,enabled:false})),
        ] },
      } });
    }
    for (const service of initialServices) {
      await tx.service.upsert({ where: { key: service.key }, create: service, update: {} });
    }
    for (const [slug, title] of initialCategories.tents) await tx.tentCategory.upsert({ where: { slug }, create: { slug, title }, update: {} });
    const tentCategory = await tx.tentCategory.findUniqueOrThrow({ where: { slug: "marquees" } });
    for (const { specifications, ...tent } of initialTents) {
      await tx.tent.upsert({ where: { slug: tent.slug }, update: {}, create: {
        ...tent, categoryId: tentCategory.id, status: "PUBLISHED",
        specifications: { create: specifications.map((spec, order) => ({ ...spec, order })) },
      } });
    }
    for (const [slug, title] of initialCategories.grain) await tx.grainCategory.upsert({ where: { slug }, create: { slug, title }, update: {} });
  }, { timeout: 30000 });
  console.log("Начальные данные проверены.");
} finally {
  await db.$disconnect();
}
