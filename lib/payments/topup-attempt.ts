import crypto from "crypto";
import { sessionSigningSecret } from "@/lib/security/runtime-secrets";

const TOKEN_VERSION = 1;
const DEFAULT_TTL_SECONDS = 15 * 60;
const MAX_CLOCK_SKEW_SECONDS = 60;

type TopupAttemptPayload = {
  v: number;
  userId: string;
  amount: number;
  expiresAt: number;
  nonce: string;
};

function sign(encodedPayload: string) {
  return crypto
    .createHmac("sha256", sessionSigningSecret())
    .update(`wallet-topup-attempt:${encodedPayload}`)
    .digest("base64url");
}

export function createWalletTopupAttemptToken(input: {
  userId: string;
  amount: number;
  ttlSeconds?: number;
  now?: Date;
}) {
  const amount = Math.trunc(input.amount);
  if (!input.userId || amount <= 0) throw new Error("اطلاعات تلاش شارژ معتبر نیست.");
  const nowSeconds = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const ttlSeconds = Math.min(30 * 60, Math.max(60, Math.trunc(input.ttlSeconds ?? DEFAULT_TTL_SECONDS)));
  const payload: TopupAttemptPayload = {
    v: TOKEN_VERSION,
    userId: input.userId,
    amount,
    expiresAt: nowSeconds + ttlSeconds,
    nonce: crypto.randomBytes(18).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyWalletTopupAttemptToken(
  token: string,
  expected: { userId: string; amount: number; now?: Date },
): TopupAttemptPayload | null {
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const encoded = token.slice(0, separator);
  const suppliedSignature = token.slice(separator + 1);
  const expectedSignature = sign(encoded);
  const supplied = Buffer.from(suppliedSignature);
  const calculated = Buffer.from(expectedSignature);
  if (supplied.length !== calculated.length || !crypto.timingSafeEqual(supplied, calculated)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<TopupAttemptPayload>;
    const nowSeconds = Math.floor((expected.now ?? new Date()).getTime() / 1000);
    if (
      payload.v !== TOKEN_VERSION
      || payload.userId !== expected.userId
      || payload.amount !== Math.trunc(expected.amount)
      || typeof payload.expiresAt !== "number"
      || payload.expiresAt < nowSeconds - MAX_CLOCK_SKEW_SECONDS
      || payload.expiresAt > nowSeconds + 31 * 60
      || typeof payload.nonce !== "string"
      || payload.nonce.length < 16
    ) return null;
    return payload as TopupAttemptPayload;
  } catch {
    return null;
  }
}
