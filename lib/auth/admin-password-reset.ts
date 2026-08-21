import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { revokeUserSessions } from "@/lib/auth/session";
import { validateUserPassword } from "@/lib/auth/user-password";

export const TEMPORARY_PASSWORD_TTL_MINUTES = 30;
const BCRYPT_ROUNDS = 12;
const TEMPORARY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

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
  | { ok: false; status: 400 | 404 | 409; message: string };

function randomTemporaryPassword() {
  const chars = Array.from({ length: 14 }, () => TEMPORARY_ALPHABET[crypto.randomInt(TEMPORARY_ALPHABET.length)]);
  chars[0] = "A";
  chars[1] = String(crypto.randomInt(2, 10));
  return chars.join("");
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
      select: { id: true, status: true, mergedIntoUserId: true, passwordCredential: { select: { passwordHash: true } } },
    });
    if (!user) return { ok: false as const, status: 404 as const, message: "کاربر پیدا نشد." };
    if (user.mergedIntoUserId) return { ok: false as const, status: 409 as const, message: "برای حساب ادغام‌شده امکان بازنشانی رمز وجود ندارد." };

    const previousHistory = await tx.passwordHistory.findMany({
      where: { userId: input.userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { passwordHash: true },
    });
    const hashes = [user.passwordCredential?.passwordHash, ...previousHistory.map((entry) => entry.passwordHash)].filter(Boolean) as string[];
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

    if (user.passwordCredential?.passwordHash) {
      await tx.passwordHistory.create({
        data: {
          userId: input.userId,
          passwordHash: user.passwordCredential.passwordHash,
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
  });

  if (!result.ok) return result;
  await revokeUserSessions(input.userId).catch(() => undefined);
  return { ...result, mode: input.mode, ...(input.mode === "temporary" ? { temporaryPassword: plaintext as string } : {}) };
}
