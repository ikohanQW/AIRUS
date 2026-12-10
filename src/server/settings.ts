import { cache } from "react";
import { settingsSchema } from "@/lib/site";
import { database } from "./db";

export const siteSettings = cache(async () => {
  const row = await database().siteSettings.findUnique({ where: { id: 1 } });
  const settings = settingsSchema.parse(row?.data ?? {});
  if (settings.wordmark.toUpperCase() === "AIRUS") settings.wordmark = "АИРУС";
  return settings;
});

export async function activeConsentVersion() {
  const [settings, legalPages] = await Promise.all([
    siteSettings(),
    database().page.count({ where: {
      path: { in: ["/privacy", "/personal-data"] },
      status: "PUBLISHED",
      blocks: { some: { enabled: true, type: "text" } },
    } }),
  ]);
  return settings.legalApproved && legalPages === 2 ? settings.consentVersion : "";
}
