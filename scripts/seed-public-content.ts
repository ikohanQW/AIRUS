import { readFile } from "node:fs/promises";
import snapshot from "../content/public-content.json";
import type { Direction } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { settingsSchema } from "@/lib/site";
import { readStoredFile, uploadFile } from "@/server/storage";

const published = { status: "PUBLISHED" } as const;

export async function seedPublicContent(tx: Prisma.TransactionClient) {
  if (await tx.siteSettings.findUnique({ where: { id: 1 }, select: { id: true } })) return;

  for (const media of snapshot.media) {
    const bytes = await readFile(new URL("../content/media/" + media.storageKey, import.meta.url));
    try {
      await uploadFile(media.storageKey, bytes, media.mime);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const existing = await readStoredFile(media.storageKey);
      if (!existing || !bytes.equals(Buffer.from(existing))) throw error;
    }
  }

  await tx.siteSettings.create({ data: { id: 1, data: settingsSchema.parse(snapshot.settings) } });
  await tx.media.createMany({ data: snapshot.media });
  await tx.page.createMany({ data: snapshot.pages.map(row => ({ ...row, ...published })) });
  await tx.pageBlock.createMany({ data: snapshot.blocks });
  await tx.service.createMany({ data: snapshot.services.map(row => ({ ...row, ...published, key: row.key as Direction })) });
  await tx.tentCategory.createMany({ data: snapshot.tentCategories });
  await tx.newsCategory.createMany({ data: snapshot.newsCategories });
  await tx.tent.createMany({ data: snapshot.tents.map(row => ({ ...row, ...published })) });
  await tx.project.createMany({ data: snapshot.projects.map(row => ({ ...row, ...published, direction: row.direction as Direction })) });
  await tx.news.createMany({ data: snapshot.news.map(row => ({ ...row, ...published })) });
  await tx.partner.createMany({ data: snapshot.partners });
  await tx.document.createMany({ data: snapshot.documents });
  await tx.tentImage.createMany({ data: snapshot.tentImages });
  await tx.projectImage.createMany({ data: snapshot.projectImages });
  await tx.newsImage.createMany({ data: snapshot.newsImages });
  await tx.tentSpecification.createMany({ data: snapshot.tentSpecifications });
  await tx.seoMetadata.createMany({ data: snapshot.seo });
}
