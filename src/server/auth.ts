import { cache } from "react";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { database } from "./db";
import { digest, opaqueToken } from "./security";
import type { PermissionKey } from "./access";

const sessionLifetime = 8 * 60 * 60;
const secure = () => process.env.COOKIE_SECURE !== "0";
const cookieName = () => secure() ? "__Host-airus-session" : "airus-session";

export const currentUser = cache(async () => {
  const token = (await cookies()).get(cookieName())?.value;
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const session = await database().session.findUnique({
    where: { tokenHash: digest(token), expiresAt: { gt: new Date() } },
    select: { user: { select: { id: true, email: true, name: true, active: true, roleKey: true, role: { include: { permissions: true } } } } },
  });
  return session?.user.active ? session.user : null;
});

export type Employee = NonNullable<Awaited<ReturnType<typeof currentUser>>>;
export const has = (user: Employee, permission: PermissionKey) => user.role.permissions.some(({ key }) => key === permission);

export async function requireUser(permission?: PermissionKey) {
  const user = await currentUser();
  if (!user) redirect("/admin/login");
  if (permission && !has(user, permission)) notFound();
  return user;
}

export async function startSession(userId: string) {
  const token = opaqueToken();
  const jar = await cookies();
  const previous = jar.get(cookieName())?.value;
  await database().$transaction([
    database().session.deleteMany({ where: { tokenHash: previous ? digest(previous) : "" } }),
    database().session.create({ data: { tokenHash: digest(token), userId, expiresAt: new Date(Date.now() + sessionLifetime * 1000) } }),
  ]);
  jar.set(cookieName(), token, { secure: secure(), httpOnly: true, sameSite: "lax", path: "/", maxAge: sessionLifetime });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(cookieName())?.value;
  if (token) await database().session.deleteMany({ where: { tokenHash: digest(token) } });
  jar.delete(cookieName());
}
