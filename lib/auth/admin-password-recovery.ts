import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { isMissingFirstLoginColumn } from "@/lib/auth/admin-auth";

const TTL_SECONDS = 10 * 60;
const MAX_ATTEMPTS = 5;

function key(email: string) {
  return `adm_password_recovery:${email.toLowerCase().trim()}`;
}

function hash(email: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${email}:${code}`).digest("hex");
}

export async function createAdminPasswordRecovery(email: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const admin = await prisma.adminUser.findUnique({ where: { email: normalizedEmail }, select: { id: true, status: true } });
  const code = String(crypto.randomInt(100000, 1000000));
  if (admin?.status === "active") {
    await redis.set(key(normalizedEmail), JSON.stringify({ adminId: admin.id, codeHash: hash(normalizedEmail, code), attempts: 0 }), "EX", TTL_SECONDS);
  }
  return { adminId: admin?.status === "active" ? admin.id : null, code, expiresIn: TTL_SECONDS };
}

export async function verifyAdminPasswordRecovery(email: string, code: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const raw = await redis.get(key(normalizedEmail));
  if (!raw) return { ok: false as const, message: "کد بازیابی منقضی شده یا معتبر نیست." };

  let record: { adminId: string; codeHash: string; attempts?: number };
  try { record = JSON.parse(raw) as typeof record; } catch { return { ok: false as const, message: "کد بازیابی معتبر نیست." }; }
  const attempts = Number(record.attempts ?? 0);
  if (attempts >= MAX_ATTEMPTS) {
    await redis.del(key(normalizedEmail));
    return { ok: false as const, message: "تعداد تلاش‌ها بیش از حد مجاز است. دوباره درخواست کد کنید." };
  }
  if (record.codeHash !== hash(normalizedEmail, code)) {
    const next = { ...record, attempts: attempts + 1 };
    await redis.set(key(normalizedEmail), JSON.stringify(next), "EX", TTL_SECONDS);
    return { ok: false as const, message: "کد بازیابی صحیح نیست." };
  }
  await redis.del(key(normalizedEmail));
  return { ok: true as const, adminId: record.adminId };
}

export async function changeCurrentAdminPassword(adminId: string, rawPassword: unknown) {
  const validation = validatePasswordPolicy(rawPassword);
  if (!validation.ok) return validation;

  const admin = await prisma.adminUser.findUnique({ where: { id: adminId }, select: { id: true, passwordHash: true, status: true } });
  if (!admin || admin.status !== "active") return { ok: false as const, message: "حساب ادمین فعال نیست." };
  if (await bcrypt.compare(validation.password, admin.passwordHash)) {
    return { ok: false as const, message: "رمز جدید نباید با رمز فعلی یکسان باشد." };
  }
  const passwordHash = await bcrypt.hash(validation.password, 12);
  try {
    await prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash, mustChangePassword: false } });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    await prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash } });
  }
  return { ok: true as const };
}

export async function resetAdminPassword(adminId: string, rawPassword: unknown) {
  const validation = validatePasswordPolicy(rawPassword);
  if (!validation.ok) return validation;
  const admin = await prisma.adminUser.findUnique({ where: { id: adminId }, select: { id: true, status: true } });
  if (!admin || admin.status !== "active") return { ok: false as const, message: "حساب ادمین فعال نیست." };
  const passwordHash = await bcrypt.hash(validation.password, 12);
  try {
    await prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash, mustChangePassword: false } });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    await prisma.adminUser.update({ where: { id: adminId }, data: { passwordHash } });
  }
  return { ok: true as const };
}
