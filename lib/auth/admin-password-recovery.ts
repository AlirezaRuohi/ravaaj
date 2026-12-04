import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { findAdminForAuth, isMissingFirstLoginColumn, revokeAllAdminSessions } from "@/lib/auth/admin-auth";
import { forgetAdminSchemaCapabilities, readAdminSchemaCapabilities } from "@/lib/auth/admin-schema";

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
  const result = await redis.eval(
    `
      local raw = redis.call('GET', KEYS[1])
      if not raw then return {0, ''} end
      local data = cjson.decode(raw)
      local attempts = tonumber(data.attempts or 0)
      if attempts >= tonumber(ARGV[2]) then
        redis.call('DEL', KEYS[1])
        return {-2, ''}
      end
      if data.codeHash ~= ARGV[1] then
        attempts = attempts + 1
        if attempts >= tonumber(ARGV[2]) then
          redis.call('DEL', KEYS[1])
          return {-2, ''}
        end
        data.attempts = attempts
        local ttl = redis.call('TTL', KEYS[1])
        if ttl < 1 then ttl = tonumber(ARGV[3]) end
        redis.call('SET', KEYS[1], cjson.encode(data), 'EX', ttl)
        return {-1, ''}
      end
      redis.call('DEL', KEYS[1])
      return {1, data.adminId}
    `,
    1,
    key(normalizedEmail),
    hash(normalizedEmail, code),
    MAX_ATTEMPTS,
    TTL_SECONDS,
  ) as [number | string, string?];

  const status = Number(result?.[0] ?? 0);
  if (status === 1 && typeof result?.[1] === "string" && result[1]) {
    return { ok: true as const, adminId: result[1] };
  }
  if (status === -1) return { ok: false as const, message: "کد بازیابی صحیح نیست." };
  if (status === -2) return { ok: false as const, message: "تعداد تلاش‌ها بیش از حد مجاز است. دوباره درخواست کد کنید." };
  return { ok: false as const, message: "کد بازیابی منقضی شده یا معتبر نیست." };
}

/**
 * Persists a new admin password hash on any schema state.
 *
 * Two details are load-bearing. The projection is pinned to `id`, because an
 * unqualified `update()` makes Prisma put every model scalar in the RETURNING
 * clause — Postgres then rejects the whole statement on a database that has not
 * applied `admin_users.userId`/`mustChangePassword` yet, so the write was lost
 * *after* the single-use recovery code had already been consumed and the admin
 * stayed locked out. And `mustChangePassword` is dropped from the payload when
 * the column is absent; the drift catch only remains as a backstop for a stale
 * capability snapshot.
 */
async function persistAdminPasswordHash(
  adminId: string,
  passwordHash: string,
  expected?: { passwordHash: string; mustChangePassword: boolean },
) {
  const capabilities = await readAdminSchemaCapabilities();
  const data = capabilities.firstLoginColumn ? { passwordHash, mustChangePassword: false } : { passwordHash };
  const where = { id: adminId, ...(expected ? { passwordHash: expected.passwordHash, status: "active" as const } : {}) };
  if (expected?.mustChangePassword && !capabilities.firstLoginColumn) throw new Error("ADMIN_CREDENTIAL_CHANGED");
  try {
    await prisma.adminUser.update({
      where: {
        ...where,
        ...(expected && capabilities.firstLoginColumn ? { mustChangePassword: expected.mustChangePassword } : {}),
      },
      data,
      select: { id: true },
    });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    forgetAdminSchemaCapabilities();
    if (expected?.mustChangePassword) throw new Error("ADMIN_CREDENTIAL_CHANGED");
    await prisma.adminUser.update({ where, data: { passwordHash }, select: { id: true } });
  }
}

export async function changeCurrentAdminPassword(adminId: string, rawPassword: unknown, currentPassword: string) {
  const validation = validatePasswordPolicy(rawPassword);
  if (!validation.ok) return validation;

  const admin = await findAdminForAuth({ id: adminId });
  if (!admin || admin.status !== "active") return { ok: false as const, message: "حساب ادمین فعال نیست." };
  if (!admin.mustChangePassword) {
    if (!currentPassword) return { ok: false as const, message: "رمز فعلی را وارد کنید." };
    const normalized = currentPassword.normalize("NFKC");
    const matches = await bcrypt.compare(normalized, admin.passwordHash) ||
      (currentPassword !== normalized && await bcrypt.compare(currentPassword, admin.passwordHash));
    if (!matches) return { ok: false as const, message: "رمز فعلی درست نیست." };
  }
  if (await bcrypt.compare(validation.password, admin.passwordHash)) {
    return { ok: false as const, message: "رمز جدید نباید با رمز فعلی یکسان باشد." };
  }
  try {
    await persistAdminPasswordHash(adminId, await bcrypt.hash(validation.password, 12), admin);
  } catch (error) {
    if (error instanceof Error && (error.message === "ADMIN_CREDENTIAL_CHANGED" || ("code" in error && error.code === "P2025"))) {
      return { ok: false as const, message: "وضعیت رمز عبور تغییر کرده است. دوباره وارد شوید." };
    }
    throw error;
  }
  await revokeAllAdminSessions(adminId, "password_changed");
  return { ok: true as const };
}

export async function resetAdminPassword(adminId: string, rawPassword: unknown) {
  const validation = validatePasswordPolicy(rawPassword);
  if (!validation.ok) return validation;
  const admin = await prisma.adminUser.findUnique({ where: { id: adminId }, select: { id: true, status: true } });
  if (!admin || admin.status !== "active") return { ok: false as const, message: "حساب ادمین فعال نیست." };
  await persistAdminPasswordHash(adminId, await bcrypt.hash(validation.password, 12));
  await revokeAllAdminSessions(adminId, "password_recovered");
  return { ok: true as const };
}
