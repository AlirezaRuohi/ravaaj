import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";

const TTL_SECONDS = 10 * 60;
const key = (token: string) => `account-merge-intent:${token}`;
const validToken = (token: unknown): token is string =>
  typeof token === "string" && /^[a-f0-9]{64}$/.test(token);

export type AccountMergeIntent = {
  sourceUserId: string;
  targetUserId: string;
  sourceChannel: "email" | "sms";
  sourceIdentifier: string;
  targetVerifiedChannel?: "email" | "sms";
  targetVerifiedIdentifier?: string;
  authorized?: boolean;
};

export function currentAccountChallengeIdentity(token: string, intent: AccountMergeIntent, channel: string, identifier: string) {
  return `account-merge-target:${token}:${intent.targetUserId}:${channel}:${identifier}`;
}

export async function createAccountMergeIntent(input: AccountMergeIntent) {
  if (input.sourceUserId === input.targetUserId) throw new Error("ACCOUNT_MERGE_SAME_USER");
  const token = crypto.randomBytes(32).toString("hex");
  await redis.set(key(token), JSON.stringify(input), "EX", TTL_SECONDS, "NX");
  return token;
}

export async function readAccountMergeIntent(token: unknown, currentUserId: string) {
  if (!validToken(token)) return null;
  const raw = await redis.get(key(token));
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as AccountMergeIntent;
    if (
      typeof data.sourceUserId !== "string" ||
      data.targetUserId !== currentUserId ||
      !["email", "sms"].includes(data.sourceChannel) ||
      typeof data.sourceIdentifier !== "string" ||
      data.sourceIdentifier.length < 3
    ) return null;
    return data;
  } catch {
    return null;
  }
}

export async function targetMergeContact(targetUserId: string) {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, status: true, mergedIntoUserId: true, phone: true, phoneVerifiedAt: true, email: true, emailVerifiedAt: true },
  });
  if (!user || user.status !== "active" || user.mergedIntoUserId) return null;
  if (user.phone && user.phoneVerifiedAt) return { channel: "sms" as const, identifier: user.phone };
  if (user.email && user.emailVerifiedAt) return { channel: "email" as const, identifier: user.email };
  return null;
}

export function maskMergeContact(channel: "email" | "sms", identifier: string) {
  if (channel === "sms") return identifier.slice(0, 4) + "••••" + identifier.slice(-3);
  const at = identifier.indexOf("@");
  const name = identifier.slice(0, at);
  return name.slice(0, 2) + "•••" + identifier.slice(at);
}

export async function authorizeAccountMergeIntent(
  token: string,
  currentUserId: string,
  channel: "email" | "sms",
  identifier: string,
) {
  const intent = await readAccountMergeIntent(token, currentUserId);
  if (!intent) return false;
  const ttl = await redis.ttl(key(token));
  if (ttl < 1) return false;
  const updated: AccountMergeIntent = {
    ...intent,
    targetVerifiedChannel: channel,
    targetVerifiedIdentifier: identifier,
    authorized: true,
  };
  return (await redis.set(key(token), JSON.stringify(updated), "EX", ttl, "XX")) === "OK";
}

export async function assertAuthorizedMergeIntent(input: {
  token?: string;
  sourceUserId: string;
  targetUserId: string;
  sourceChannel: "email" | "sms";
  sourceIdentifier: string;
}) {
  const intent = await readAccountMergeIntent(input.token, input.targetUserId);
  if (!intent || !intent.authorized ||
      intent.sourceUserId !== input.sourceUserId ||
      intent.sourceChannel !== input.sourceChannel ||
      intent.sourceIdentifier !== input.sourceIdentifier) return false;
  const current = await targetMergeContact(input.targetUserId);
  return Boolean(current && current.channel === intent.targetVerifiedChannel && current.identifier === intent.targetVerifiedIdentifier);
}

export async function deleteAccountMergeIntent(token: string) {
  if (validToken(token)) await redis.del(key(token));
}
