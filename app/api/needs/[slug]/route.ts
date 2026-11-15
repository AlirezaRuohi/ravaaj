import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { dbUpdateNeed, dbDeleteNeed, dbGetNeedDetailBySlug, type NeedSubmission } from "@/lib/data/needs";
import { getSessionUserId } from "@/lib/auth/session";
import { getNeedViewerSignalState } from "@/lib/data/interactions";
import { prisma } from "@/lib/db/prisma";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withApiErrors("app/api/needs/[slug]/route.ts:GET", "دریافت نیاز", async () => {
    const { slug } = await params;
    const userId = await getSessionUserId();
    const need = await dbGetNeedDetailBySlug(slug, { viewerUserId: userId });
    if (!need) {
      const existing = await prisma.need.findFirst({ where: { slug, contentKind: "need" }, select: { status: true } });
      if (existing?.status === "removed") {
        return NextResponse.json({ error: "این نیاز حذف شده است.", code: "removed" }, { status: 410 });
      }
      return NextResponse.json({ error: "نیاز انتخاب‌شده پیدا نشد." }, { status: 404 });
    }
    const signalState = userId ? await getNeedViewerSignalState(userId, slug) : { tester: false, willingToPay: false };
    return NextResponse.json({
      need,
      viewer: {
        loggedIn: Boolean(userId),
        isTester: signalState.tester,
        isPayer: signalState.willingToPay,
      },
    }, {
      headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  return withApiErrors("app/api/needs/[slug]/route.ts:PATCH", "ویرایش نیاز", async () => {
    const { slug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("need-update", userId, { limit: 30 });
    if (limited) return limited;
    const bodyResult = await readBoundedJsonObject(request, 128 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value as Partial<NeedSubmission> & { coverUrl?: string };
    try {
      const result = await dbUpdateNeed(slug, userId, body);
      if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
      return NextResponse.json({
        ok: true,
        pendingReview: result.pendingReview,
        requestId: result.requestId,
        message: result.pendingReview ? "تغییرات نیاز برای بررسی ادمین ارسال شد." : "تغییرات نیاز ذخیره شد.",
      });
    } catch (error) {
      throw error;
    }
  });

  });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  return withApiErrors("app/api/needs/[slug]/route.ts:DELETE", "حذف نیاز", async () => {
    const { slug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("need-delete", userId, { limit: 10, windowSeconds: 60 * 60 });
    if (limited) return limited;
    const result = await dbDeleteNeed(slug, userId);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  });

  });
}
