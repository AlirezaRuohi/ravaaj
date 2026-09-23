import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { revokeUserSessions } from "@/lib/auth/session";
import { validateUserPassword } from "@/lib/auth/user-password";

export const TEMPORARY_PASSWORD_TTL_MINUTES = 30;
const BCRYPT_ROUNDS = 12;
const TEMPORARY_UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const TEMPORARY_LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const TEMPORARY_DIGITS = "23456789";
const TEMPORARY_SPECIAL = "!@#$%*-_+=";
const TEMPORARY_ALPHABET =
  TEMPORARY_UPPERCASE + TEMPORARY_LOWERCASE + TEMPORARY_DIGITS + TEMPORARY_SPECIAL;

export const PASSWORD_CREDENTIAL_SCHEMA_PENDING_MESSAGE =
  "ذخیره‌سازی رمز کاربران هنوز روی پایگاه‌داده ساخته نشده است. ابتدا workflow «Release database» را اجرا کنید و بعد رمز را تغییر دهید.";

export type AdminPasswordResetMode = "temporary" | "manual";

export type AdminPasswordResetResult =
  | {
      ok: true;
      requestId: string;
      mode: AdminPasswordResetMode;
      temporaryPassword?: string;
      changedAt: Date;
      expiresAt: Date | null;
    }
  | { ok: false; status: 400 | 404 | 409 | 503; message: string };

function randomCharacter(alphabet: string) {
  return alphabet[crypto.randomInt(alphabet.length)];
}

function shuffleWithCrypto(values: string[]) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(index + 1);
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

function randomTemporaryPassword() {
  const chars = [
    randomCharacter(TEMPORARY_UPPERCASE),
    randomCharacter(TEMPORARY_LOWERCASE),
    randomCharacter(TEMPORARY_DIGITS),
    randomCharacter(TEMPORARY_SPECIAL),
  ];
  while (chars.length < 14) chars.push(randomCharacter(TEMPORARY_ALPHABET));
  return shuffleWithCrypto(chars).join("");
}

export async function resetUserPasswordByAdmin(input: {
  userId: string;
  adminId: string;
  mode: AdminPasswordResetMode;
  password?: unknown;
  reason: string;
}): Promise<AdminPasswordResetResult> {
  const reason = input.reason.trim().slice(0, 1200);
  if (!reason) return { ok: false, status: 400, message: "دلیل بازنشانی رمز را ثبت کنید تا در Audit قابل پیگیری باشد." };

  let plaintext = input.mode === "temporary" ? randomTemporaryPassword() : input.password;
  const validation = validateUserPassword(plaintext);
  if (!validation.ok) return { ok: false, status: 400, message: validation.message };
  plaintext = validation.password;

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: input.userId },
      // Read the credential row separately: joining it makes an ordinary user
      // lookup fail outright on a database where the optional credential table
      // has not been created yet.
      select: { id: true, status: true, mergedIntoUserId: true },
    });
    if (!user) return { ok: false as const, status: 404 as const, message: "کاربر پیدا نشد." };
    if (user.mergedIntoUserId) return { ok: false as const, status: 409 as const, message: "برای حساب ادغام‌شده امکان بازنشانی رمز وجود ندارد." };

    const credential = await tx.userPasswordCredential.findUnique({
      where: { userId: input.userId },
      select: { passwordHash: true },
    });
    const previousHistory = await tx.passwordHistory.findMany({
      where: { userId: input.userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { passwordHash: true },
    });
    const hashes = [credential?.passwordHash, ...previousHistory.map((entry) => entry.passwordHash)].filter(Boolean) as string[];
    if (input.mode === "manual" && hashes.length && (await Promise.all(hashes.map((hash) => bcrypt.compare(plaintext as string, hash)))).some(Boolean)) {
      return { ok: false as const, status: 409 as const, message: "رمز جدید نباید با پنج رمز قبلی یکسان باشد." };
    }

    const passwordHash = await bcrypt.hash(plaintext as string, BCRYPT_ROUNDS);
    const changedAt = new Date();
    const expiresAt = input.mode === "temporary" ? new Date(changedAt.getTime() + TEMPORARY_PASSWORD_TTL_MINUTES * 60 * 1000) : null;
    const requestId = crypto.randomUUID();
    const request = await tx.passwordResetRequest.create({
      data: {
        id: requestId,
        userId: input.userId,
        requestedByAdminId: input.adminId,
        method: input.mode,
        status: "completed",
        reason,
        expiresAt,
        completedAt: changedAt,
      },
    });

    if (credential?.passwordHash) {
      await tx.passwordHistory.create({
        data: {
          userId: input.userId,
          passwordHash: credential.passwordHash,
          source: "admin_reset_previous",
          changedByAdminId: input.adminId,
          resetRequestId: request.id,
        },
      });
    }

    await tx.userPasswordCredential.upsert({
      where: { userId: input.userId },
      create: { userId: input.userId, passwordHash, mustChangePassword: input.mode === "temporary", temporaryExpiresAt: expiresAt, changedAt },
      update: { passwordHash, mustChangePassword: input.mode === "temporary", temporaryExpiresAt: expiresAt, changedAt },
    });

    return { ok: true as const, requestId, changedAt, expiresAt };
    // A password can only be stored in `user_password_credentials`; unlike a
    // read there is nothing to degrade to, so an unmigrated database has to be
    // reported as a temporary outage instead of an opaque 500.
  }).catch((error: unknown) => {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.error("[admin:user-password-reset] credential schema unavailable", {
      userId: input.userId,
      code: typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : undefined,
    });
    return { ok: false as const, status: 503 as const, message: PASSWORD_CREDENTIAL_SCHEMA_PENDING_MESSAGE };
  });

  if (!result.ok) return result;
  await revokeUserSessions(input.userId).catch(() => undefined);
  return { ...result, mode: input.mode, ...(input.mode === "temporary" ? { temporaryPassword: plaintext as string } : {}) };
}
