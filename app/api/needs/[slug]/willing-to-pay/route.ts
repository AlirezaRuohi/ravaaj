import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidIntegerInput, normalizeInputDigits } from "@/lib/validation/input-validation";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

export const dynamic = "force-dynamic";
const TYPE = "willing_to_pay";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeSlug((await params).slug);
  const need = await prisma.need.findFirst({ where: { slug, status: { in: ["approved", "published"] } }, select: { id: true, willingToPayCount: true } });
  if (!need) return NextResponse.json({ message: "نیاز عمومی پیدا نشد." }, { status: 404 });
  const userId = await getSessionUserId();
  const signal = userId ? await prisma.needDemandSignal.findUnique({ where: { needId_userId_type: { needId: need.id, userId, type: TYPE } } }) : null;
  return NextResponse.json({ active: Boolean(signal), amount: signal?.amount ?? null, count: need.willingToPayCount, loggedIn: Boolean(userId) });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت تمایل به پرداخت ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-willing-to-pay", identifier: userId, limit: 30, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const slug = decodeSlug((await params).slug);
  const bodyResult = await readBoundedJsonObject(request, 8 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (body.active !== undefined && typeof body.active !== "boolean") return NextResponse.json({ message: "وضعیت تمایل به پرداخت معتبر نیست." }, { status: 400 });
  if (body.amount !== undefined && body.amount !== null && body.amount !== ""
    && !isValidIntegerInput(body.amount, { min: 10_000, max: 1_000_000_000 })) {
    return NextResponse.json({ message: "مبلغ باید عدد صحیح و بین ۱۰ هزار تا یک میلیارد تومان باشد." }, { status: 400 });
  }
  const amount = body.amount === undefined || body.amount === null || body.amount === ""
    ? null
    : Number(normalizeInputDigits(body.amount));
  const need = await prisma.need.findUnique({ where: { slug }, select: { id: true, status: true, ownerWorkspaceId: true, authorUserId: true } });
  if (!need) return NextResponse.json({ message: "نیاز پیدا نشد." }, { status: 404 });
  if (body.active !== false) {
    if (!["approved", "published"].includes(need.status)) return NextResponse.json({ message: "این نیاز در دسترس عمومی نیست." }, { status: 404 });
    const managesNeed = await userCanManageOwnedEntity({ userId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId });
    if (managesNeed) return NextResponse.json({ message: "برای نیاز خودت نمی‌توانی سیگنال تقاضا ثبت کنی." }, { status: 409 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.needDemandSignal.findUnique({ where: { needId_userId_type: { needId: need.id, userId, type: TYPE } } });
    const shouldActivate = body.active === undefined ? !existing : Boolean(body.active);
    if (!shouldActivate) {
      if (existing) await tx.needDemandSignal.delete({ where: { id: existing.id } });
      await tx.entityInteraction.deleteMany({ where: { userId, entityType: "need", slug, type: TYPE } });
    } else {
      await tx.needDemandSignal.upsert({
        where: { needId_userId_type: { needId: need.id, userId, type: TYPE } },
        update: { amount },
        create: { needId: need.id, userId, type: TYPE, amount },
      });
      await tx.entityInteraction.upsert({
        where: { userId_entityType_slug_type: { userId, entityType: "need", slug, type: TYPE } },
        update: {},
        create: { userId, entityType: "need", slug, type: TYPE },
      });
    }
    const count = await tx.needDemandSignal.count({ where: { needId: need.id, type: TYPE } });
    const aggregate = await tx.needDemandSignal.aggregate({ where: { needId: need.id, type: TYPE, amount: { not: null } }, _avg: { amount: true } });
    await tx.need.update({ where: { id: need.id }, data: { willingToPayCount: count } });
    return { active: shouldActivate, count, averageAmount: Math.round(aggregate._avg.amount ?? 0), amount: shouldActivate ? amount : null };
  });
  return NextResponse.json({ ok: true, ...result });
}
