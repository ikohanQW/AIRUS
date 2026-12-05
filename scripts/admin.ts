import "dotenv/config";
import { z } from "zod";
import { database } from "@/server/db";
import { normalizeEmail, passwordHash } from "@/server/security";

async function stdin() {
  if (process.stdin.isTTY) return "";
  let value = "";
  for await (const chunk of process.stdin) {
    value += String(chunk);
    if (value.length > 200) break;
  }
  return value.replace(/\r?\n$/, "");
}

const [action, inputEmail, name = "Администратор"] = process.argv.slice(2);
const email = z.email().max(200).parse(normalizeEmail(inputEmail ?? ""));
const input = z.string().min(14).max(128).parse(process.env.AIRUS_ADMIN_PASSWORD || await stdin());
const db = database();
try {
  const encoded = await passwordHash(input);
  if (action === "create") {
    await db.user.create({ data: { email, name, passwordHash: encoded, roleKey: "super" } });
  } else if (action === "reset") {
    await db.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { email }, data: { passwordHash: encoded } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.resetToken.deleteMany({ where: { userId: user.id } });
      await tx.auditLog.create({ data: { action: "console-password-reset", entity: "user", entityId: user.id } });
    });
  } else {
    throw new Error("Укажите create или reset");
  }
  console.log("Готово.");
} finally {
  await db.$disconnect();
}
