import { NextResponse } from "next/server";
import { dbCreateNeed, dbListNeeds, deriveNeedSolutionStatuses, NeedReferenceValidationError, NeedValidationError, type NeedSubmission } from "@/lib/data/needs";
import { listRankedNeeds } from "@/lib/data/ranking";
import { getCurrentUser } from "@/lib/auth/session";
import { getEntityStatesForSlugs, type InteractionState } from "@/lib/data/interactions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const user = await getCurrentUser();
    const includeMine = url.searchParams.get("includeMine") === "1" && Boolean(user);
    const [rows, ranking] = await Promise.all([
      dbListNeeds({ viewerUserId: user?.id, includeOwnerNonPublic: includeMine }),
      listRankedNeeds(),
    ]);
    const rankBySlug = new Map<string, { slug: string; rank: number; score: number }>(
      ranking.map((item) => [item.slug, item]),
    );
    const isOwnerOnly = (row: (typeof rows)[number]) => {
      const meta = (row.metadata ?? {}) as Record<string, unknown>;
      const isPublic = ["approved", "published"].includes(String(row.status)) && meta.allowPublic !== false;
      return Boolean(user && row.authorUserId === user.id && !isPublic);
    };
    const sortedRows = [...rows].sort((a, b) => {
      const ownerPriority = Number(isOwnerOnly(b)) - Number(isOwnerOnly(a));
      if (ownerPriority) return ownerPriority;
      return (rankBySlug.get(a.slug)?.rank ?? 999_999) - (rankBySlug.get(b.slug)?.rank ?? 999_999);
    });
    const interactionStates: Record<string, InteractionState> = user
      ? await getEntityStatesForSlugs(user.id, "need", sortedRows.map((row) => row.slug))
      : {};
    const solutionStatuses = await deriveNeedSolutionStatuses(sortedRows);
    const needs = sortedRows.map((n) => {
      const meta = (n.metadata ?? {}) as Record<string, unknown>;
      const solutionStatus = solutionStatuses.get(n.slug) ?? "بدون راه‌حل";
      return {
        slug: n.slug,
        title: n.title,
        description: n.description,
        summary: typeof meta.summary === "string" ? meta.summary : typeof meta.subtitle === "string" ? meta.subtitle : null,
        category: n.category ?? null,
        cover: (typeof meta.coverImage === "string" && meta.coverImage) || (typeof meta.cover === "string" && meta.cover) || (typeof meta.image === "string" && meta.image) || null,
        supportCount: n.wantsCount,
        readyCount: n.testersCount,
        collectedAmount: n.collectedAmount,
        hasSolution: solutionStatus !== "بدون راه‌حل",
        hasRelatedProduct: solutionStatus === "محصول مرتبط دارد",
        solutionStatus,
        createdAt: n.createdAt.toISOString(),
        rank: rankBySlug.get(n.slug)?.rank ?? null,
        rankScore: rankBySlug.get(n.slug)?.score ?? 0,
        supported: interactionStates[n.slug]?.support ?? false,
        loggedIn: Boolean(user),
        reviewStatus: n.status,
        isOwner: Boolean(user && n.authorUserId === user.id),
        visibility: ["approved", "published"].includes(String(n.status)) && meta.allowPublic !== false ? "public" : "owner_only",
      };
    });
    return NextResponse.json({ needs }, {
      headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    });
  } catch (error) {
    console.error("[needs:list] failed", error);
    return NextResponse.json(
      { needs: [], message: "دریافت نیازها از دیتابیس ناموفق بود. لطفاً دوباره تلاش کنید." },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
    );
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "برای ثبت نیاز ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-create", identifier: user.id, limit: 12, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await request.json().catch(() => ({}))) as Partial<NeedSubmission>;
  if (!body.title?.trim() || !body.summary?.trim() || !body.category?.trim() || !body.problem?.trim() || !body.description?.trim()) {
    return NextResponse.json({ message: "عنوان، توضیح کوتاه، دسته‌بندی، صورت مسئله و شرح کامل نیاز را وارد کن." }, { status: 400 });
  }

  try {
    const need = await dbCreateNeed(body as NeedSubmission, user.id);
    return NextResponse.json({ ok: true, slug: need.slug, message: "نیاز ثبت شد و برای بررسی ارسال شد." }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ثبت نیاز ناموفق بود.";
    const status = error instanceof NeedReferenceValidationError || error instanceof NeedValidationError ? 400 : 500;
    return NextResponse.json({ message }, { status });
  }
}
