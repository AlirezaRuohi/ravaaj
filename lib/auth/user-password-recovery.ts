import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { validateAuthIdentity, type AuthChannel } from "@/lib/auth/identity";
import { validateUserPassword } from "@/lib/auth/user-password";
import { revokeUserSessions } from "@/lib/auth/session";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

const TTL_SECONDS = 10 * 60;
const MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 12;

type PasswordRecoveryTransaction = {
  user: {
    findUnique(args: object): Promise<{
      id: string;
      status: string;
      mergedIntoUserId: string | null;
      passwordCredential: { passwordHash: string } | null;
    } | null>;
  };
  passwordHistory: {
    findMany(args: object): Promise<Array<{ passwordHash: string }>>;
    create(args: object): Promise<unknown>;
  };
  passwordResetRequest: {
    create(args: object): Promise<{ id: string }>;
  };
  userPasswordCredential: {
    upsert(args: object): Promise<unknown>;
  };
};

function recoveryKey(identifier: string) {
  return `user_password_recovery:${identifier}`;
}

function hashCode(identifier: string, code: string) {
  return crypto.createHmac("sha256", sessionSigningSecret()).update(`${identifier}:${code}`).digest("hex");
}

function deriveRecoveryCode(identifier: string, challengeId: string) {
  const digest = crypto
    .createHmac("sha256", sessionSigningSecret())
    .update(`password-recovery:${identifier}:${challengeId}`)
    .digest("hex");
  const value = Number.parseInt(digest.slice(0, 12), 16) % 900_000;
  return String(100_000 + value);
}

export async function createUserPasswordRecovery(identifier: unknown, channel?: unknown) {
  const identity = validateAuthIdentity(identifier, channel);
  if (!identity.ok) return identity;

  const user = identity.phone
    ? await prisma.user.findUnique({
        where: { phone: identity.phone },
        select: { id: true, status: true, mergedIntoUserId: true, passwordCredential: { select: { userId: true } } },
      })
    : await prisma.user.findUnique({
        where: { email: identity.email! },
        select: { id: true, status: true, mergedIntoUserId: true, passwordCredential: { select: { userId: true } } },
      });

  const blocked = Boolean(user && (user.status !== "active" || user.mergedIntoUserId));
  const eligible = Boolean(user) && !blocked;
  // Account status is retained only for server-side diagnostics. Public recovery
  // responses deliberately do not expose existence or status of the account.
  const accountStatus = user ? (user.mergedIntoUserId ? "merged" : user.status) : null;
  const challengeUserId = eligible && user
    ? user.id
    : "__rawag_password_recovery_decoy__";
  const proposedChallengeId = crypto.randomBytes(24).toString("hex");
  const proposedCode = deriveRecoveryCode(identity.identifier, proposedChallengeId);
  const challengeResult = await redis.eval(
    `
      local raw = redis.call('GET', KEYS[1])
      if raw then
        local ok, data = pcall(cjson.decode, raw)
        if ok and data.challengeId and data.userId == ARGV[1] then
          local ttl = redis.call('TTL', KEYS[1])
          if ttl < 1 then ttl = 1 end
          return {0, data.challengeId, ttl}
        end
      end
      redis.call('SET', KEYS[1], cjson.encode({
        userId = ARGV[1],
        challengeId = ARGV[2],
        codeHash = ARGV[3],
        attempts = 0
      }), 'EX', ARGV[4])
      return {1, ARGV[2], tonumber(ARGV[4])}
    `,
    1,
    recoveryKey(identity.identifier),
    challengeUserId,
    proposedChallengeId,
    hashCode(identity.identifier, proposedCode),
    TTL_SECONDS,
  ) as [number | string, string, number | string];
  const createdNew = Number(challengeResult?.[0] ?? 0) === 1;
  const challengeId = String(challengeResult?.[1] || proposedChallengeId);
  const expiresIn = Math.max(1, Number(challengeResult?.[2] ?? TTL_SECONDS));
  const code = deriveRecoveryCode(identity.identifier, challengeId);

  return {
    ok: true as const,
    eligible,
    accountStatus,
    reason: !user ? ("no_account" as const) : blocked ? ("blocked" as const) : ("ok" as const),
    identifier: identity.identifier,
    channel: identity.channel as AuthChannel,
    code,
    expiresIn,
    createdNew,
  };
}

export async function verifyUserPasswordRecovery(identifier: unknown, channel: unknown, code: string) {
  const identity = validateAuthIdentity(identifier, channel);
  if (!identity.ok) return identity;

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
      return {1, data.userId}
    `,
    1,
    recoveryKey(identity.identifier),
    hashCode(identity.identifier, code),
    MAX_ATTEMPTS,
    TTL_SECONDS,
  ) as [number | string, string?];

  const status = Number(result?.[0] ?? 0);
  if (status === 1 && typeof result?.[1] === "string" && result[1]) {
    return { ok: true as const, userId: result[1] };
  }
  if (status === -1) return { ok: false as const, message: "کد بازیابی صحیح نیست." };
  if (status === -2) return { ok: false as const, message: "تعداد تلاش‌ها بیش از حد مجاز است. دوباره کد بگیر." };
  return { ok: false as const, message: "کد بازیابی منقضی شده یا معتبر نیست." };
}

export async function deleteUserPasswordRecovery(identifier: unknown, channel?: unknown) {
  const identity = validateAuthIdentity(identifier, channel);
  if (!identity.ok) return;
  await redis.del(recoveryKey(identity.identifier));
}

export async function resetUserPasswordFromRecovery(userId: string, rawPassword: unknown) {
  const validation = validateUserPassword(rawPassword);
  if (!validation.ok) return validation;

  const changedAt = new Date();
  const passwordHash = await bcrypt.hash(validation.password, BCRYPT_ROUNDS);

  try {
    await prisma.$transaction(async (transaction: unknown) => {
      const tx = transaction as PasswordRecoveryTransaction;
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true, status: true, mergedIntoUserId: true, passwordCredential: { select: { passwordHash: true } } },
      });
      if (!user || user.status !== "active" || user.mergedIntoUserId) {
        throw new Error("PASSWORD_RECOVERY_USER_UNAVAILABLE");
      }

      if (user.passwordCredential) {
        const recent = await tx.passwordHistory.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          take: 5,
          select: { passwordHash: true },
        });
        const reused = (await Promise.all(
          [user.passwordCredential.passwordHash, ...recent.map((entry) => entry.passwordHash)]
            .map((hash) => bcrypt.compare(validation.password, hash)),
        )).some(Boolean);
        if (reused) throw new Error("PASSWORD_RECENTLY_USED");
      }

      const resetRequest = await tx.passwordResetRequest.create({
        data: {
          userId,
          method: "self_service_otp",
          status: "completed",
          reason: "user_forgot_password",
          completedAt: changedAt,
        },
        select: { id: true },
      });
      if (user.passwordCredential) {
        await tx.passwordHistory.create({
          data: {
            userId,
            passwordHash: user.passwordCredential.passwordHash,
            source: "user_recovery",
            resetRequestId: resetRequest.id,
          },
        });
      }
      await tx.userPasswordCredential.upsert({
        where: { userId },
        create: { userId, passwordHash, changedAt },
        update: { passwordHash, mustChangePassword: false, temporaryExpiresAt: null, changedAt },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "PASSWORD_RECENTLY_USED") {
      return { ok: false as const, message: "این رمز قبلاً استفاده شده است؛ یک رمز تازه انتخاب کن." };
    }
    if (error instanceof Error && error.message === "PASSWORD_RECOVERY_USER_UNAVAILABLE") {
      return { ok: false as const, message: "بازیابی رمز برای این حساب در دسترس نیست." };
    }
    throw error;
  }

  await revokeUserSessions(userId).catch(() => undefined);
  return { ok: true as const, changedAt };
}
