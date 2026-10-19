import { createHash, randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { getReferralLink, normalizeInviteCode } from "@/lib/auth/referral-links";

export const REFERRAL_VISITOR_COOKIE = "ravaj_ref_visitor";

export async function validStandardReferralCode(code: string) {
  const normalized = normalizeInviteCode(code);
  if (!/^[A-Z][A-Z0-9-]{3,15}$/.test(normalized)) return null;
  const link = await getReferralLink(normalized);
  if (link) return link.kind === "standard" && link.active ? normalized : null;
  const native = await prisma.user.findUnique({ where: { referralCode: normalized }, select: { id: true } });
  return native ? normalized : null;
}

export async function recordReferralVisit(code: string, visitor: string) {
  const valid = await validStandardReferralCode(code);
  if (!valid) return false;
  const visitorHash = createHash("sha256").update(visitor).digest("hex");
  await prisma.referralLinkVisit.upsert({
    where: { code_visitorHash: { code: valid, visitorHash } },
    create: { code: valid, visitorHash },
    update: { viewCount: { increment: 1 } },
  });
  return true;
}

export async function recordReferralSignup(code: string, userId: string) {
  const valid = await validStandardReferralCode(code);
  if (!valid) return;
  await prisma.referralLinkSignup.upsert({
    where: { userId },
    create: { userId, code: valid },
    update: {},
  });
}

export function newReferralVisitorId() {
  return randomUUID();
}

export function validReferralVisitorId(value: string | undefined) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
}

export type ReferralLinkMetrics = {
  views: number;
  uniqueVisitors: number;
  signups: number;
  conversionRate: number;
};

export async function referralLinkMetrics(codes: string[]) {
  const result: Record<string, ReferralLinkMetrics> = {};
  const uniqueCodes = [...new Set(codes.map(normalizeInviteCode))];
  if (!uniqueCodes.length) return result;
  const [visits, signups] = await Promise.all([
    prisma.referralLinkVisit.groupBy({
      by: ["code"],
      where: { code: { in: uniqueCodes } },
      _sum: { viewCount: true },
      _count: { _all: true },
    }),
    prisma.referralLinkSignup.groupBy({
      by: ["code"],
      where: { code: { in: uniqueCodes } },
      _count: { _all: true },
    }),
  ]);
  for (const code of uniqueCodes) result[code] = { views: 0, uniqueVisitors: 0, signups: 0, conversionRate: 0 };
  for (const item of visits) {
    result[item.code] = {
      ...result[item.code],
      views: item._sum.viewCount ?? 0,
      uniqueVisitors: item._count._all,
    };
  }
  for (const item of signups) result[item.code].signups = item._count._all;
  for (const metric of Object.values(result)) {
    metric.conversionRate = metric.uniqueVisitors ? Math.round(metric.signups / metric.uniqueVisitors * 10000) / 100 : 0;
  }
  return result;
}
