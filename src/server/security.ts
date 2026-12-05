import { createHash, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { database } from "./db";

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const opaqueToken = () => randomBytes(32).toString("base64url");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const passwordHash = (value: string) => hash(value, { memoryCost: 65536, timeCost: 3, parallelism: 1 });
export const passwordValid = (encoded: string, value: string) => verify(encoded, value);

export function requestAddress(headers: Headers) {
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",").at(-1)?.trim().slice(0, 90) || "unknown";
  }
  return "local";
}

export async function allowedAttempt(scope: string, key: string, maximum: number, minutes: number) {
  const now = new Date();
  const expires = new Date(now.getTime() + minutes * 60_000);
  const [record] = await database().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (key, count, "expiresAt")
    VALUES (${scope + ":" + digest(key)}, 1, ${expires})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RateLimit".count + 1, ${maximum + 1}) END,
      "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN ${expires} ELSE "RateLimit"."expiresAt" END
    RETURNING count
  `;
  return record.count <= maximum;
}

export function sameOrigin(request: Request) {
  try {
    return new URL(request.headers.get("origin") ?? "").origin === new URL(process.env.SITE_URL || request.url).origin;
  } catch {
    return false;
  }
}
