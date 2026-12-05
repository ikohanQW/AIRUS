"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { database } from "./db";
import { endSession, requireUser, startSession } from "./auth";
import { allowedAttempt, digest, normalizeEmail, opaqueToken, passwordHash, passwordValid, requestAddress } from "./security";
import { sendMail } from "./mail";
import { publicOrigin } from "@/lib/site";

const emailSchema = z.email().max(200);
const newPassword = z.string().min(14).max(128);
let dummyHash: Promise<string> | undefined;
const authError = (url: string, code: string): never => redirect(url + (url.includes("?") ? "&" : "?") + "error=" + code);

export async function login(form: FormData) {
  const email = normalizeEmail(String(form.get("email") || ""));
  const password = String(form.get("password") || "");
  const errorPage = "/admin/login";
  if (!emailSchema.safeParse(email).success || password.length < 1 || password.length > 128) authError(errorPage, "credentials");
  const address = requestAddress(await headers());
  const [byAccount, byAddress] = await Promise.all([
    allowedAttempt("login-email", email, 8, 15), allowedAttempt("login-address", address, 35, 15),
  ]);
  if (!byAccount || !byAddress) authError(errorPage, "limit");
  const db = database();
  const user = await db.user.findUnique({ where: { email } });
  const encoded = user?.passwordHash || await (dummyHash ??= passwordHash(opaqueToken()));
  const valid = await passwordValid(encoded, password);
  if (!user || !user.active || !valid) return authError(errorPage, "credentials");
  await startSession(user.id);
  await db.auditLog.create({ data: { action:"login", entity:"user", entityId:user.id, userId:user.id } });
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

export async function requestPasswordReset(form: FormData) {
  const email = normalizeEmail(String(form.get("email") || ""));
  const address = requestAddress(await headers());
  if (emailSchema.safeParse(email).success && await allowedAttempt("reset-address", address, 12, 30) &&
      await allowedAttempt("reset-email", email, 3, 60) && process.env.SMTP_HOST && process.env.SMTP_FROM) {
    const user = await database().user.findUnique({ where: { email, active: true } });
    if (user) {
      const token = opaqueToken();
      const tokenHash = digest(token);
      await database().resetToken.create({ data: { tokenHash, userId:user.id, expiresAt:new Date(Date.now() + 30 * 60_000) } });
      try {
        const url = new URL("/admin/reset", publicOrigin());
        url.searchParams.set("token", token);
        await sendMail(email, "Восстановление доступа к Аирус", "Ссылка действует 30 минут.\n\n" + url.href);
      } catch {
        await database().resetToken.deleteMany({ where: { tokenHash } });
        console.error("Could not send an AIRUS password reset message");
      }
    }
  }
  redirect("/admin/reset?sent=1");
}

export async function finishPasswordReset(form: FormData) {
  const token = String(form.get("token") || "");
  const parsed = newPassword.safeParse(form.get("password"));
  if (!/^[\w-]{43}$/.test(token)) return authError("/admin/reset", "token");
  if (!parsed.success || parsed.data !== form.get("repeat")) return authError("/admin/reset?token=" + token, "password");
  if (!await allowedAttempt("reset-finish", requestAddress(await headers()), 15, 15)) return authError("/admin/reset", "limit");
  const db = database();
  const tokenHash = digest(token);
  const reset = await db.resetToken.findUnique({ where: { tokenHash, expiresAt: { gt:new Date() }, user: { active:true } } });
  if (!reset) return authError("/admin/reset", "token");
  const encoded = await passwordHash(parsed.data);
  const success = await db.$transaction(async (tx) => {
    const user = await tx.user.updateMany({ where: { id:reset.userId, active:true, resetTokens:{ some:{ tokenHash, expiresAt:{ gt:new Date() } } } }, data:{ passwordHash:encoded } });
    if (!user.count) return false;
    await tx.session.deleteMany({ where:{ userId:reset.userId } });
    await tx.resetToken.deleteMany({ where:{ userId:reset.userId } });
    await tx.auditLog.create({ data:{ action:"password-reset", entity:"user", entityId:reset.userId, userId:reset.userId } });
    return true;
  });
  if (!success) return authError("/admin/reset", "token");
  redirect("/admin/login?updated=1");
}

export async function changePassword(form: FormData) {
  const account = await requireUser();
  const password = String(form.get("current") || "");
  const parsed = newPassword.safeParse(form.get("password"));
  const path = "/admin/account";
  if (!parsed.success || parsed.data !== form.get("repeat")) return authError(path, "password");
  if (!await allowedAttempt("password-change", account.id, 8, 15)) return authError(path, "limit");
  const db = database();
  const user = await db.user.findUnique({ where:{ id:account.id } });
  if (!user || password.length > 128 || !await passwordValid(user.passwordHash, password)) return authError(path, "credentials");
  const encoded = await passwordHash(parsed.data);
  const updated = await db.$transaction(async (tx) => {
    const result = await tx.user.updateMany({ where:{ id:user.id, passwordHash:user.passwordHash }, data:{ passwordHash:encoded } });
    if (!result.count) return false;
    await tx.session.deleteMany({ where:{ userId:user.id } });
    await tx.resetToken.deleteMany({ where:{ userId:user.id } });
    await tx.auditLog.create({ data:{ action:"change-password", entity:"user", entityId:user.id, userId:user.id } });
    return true;
  });
  if (!updated) return authError(path, "credentials");
  await startSession(user.id);
  redirect(path + "?saved=1");
}
