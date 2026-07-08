import { NextResponse } from "next/server";
import { dbCreateNeed, dbListNeeds, type NeedSubmission } from "@/lib/data/needs";
import { listRankedNeeds } from "@/lib/data/ranking";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// فهرستِ نیازهای منتشر/تأییدشده برای صفحهٔ عمومی /needs (تا نیازهای ساخته‌شده دیده شوند).
export async function GET() {
  const [rows, ranking] = await Promise.all([dbListNeeds(), listRankedNeeds()]);
  const rankBySlug = new Map(ranking.map((item) => [item.slug, item] as const));
  const sortedRows = [...rows].sort((a, b) => (rankBySlug.get(a.slug)?.rank ?? 999_999) - (rankBySlug.get(b.slug)?.rank ?? 999_999));
  const needs = sortedRows.map((n) => {
    const meta = (n.metadata ?? {}) as Record<string, unknown>;
    const relatedProducts = Array.isArray(meta.relatedProducts) ? meta.relatedProducts : [];
    const hasRelatedProduct =
      (typeof meta.relatedProductSlug === "string" && meta.relatedProductSlug.trim().length > 0) ||
      (Array.isArray(meta.relatedProductSlugs) && meta.relatedProductSlugs.some((item) => typeof item === "string" && item.trim().length > 0)) ||
      relatedProducts.some((item) => Boolean(item));
    const rawSolutionStatus = typeof meta.solutionStatus === "string" ? meta.solutionStatus.trim() : "";
    const hasWorkInProgress = Boolean(n.currentSolution || n.solution || n.demoUrl || (n.stage && n.stage !== "idea"));
    const solutionStatus = rawSolutionStatus === "محصول مرتبط دارد" && !hasRelatedProduct
      ? hasWorkInProgress ? "در حال ساخت" : "بدون راه‌حل"
      : rawSolutionStatus || (hasWorkInProgress ? "در حال ساخت" : "بدون راه‌حل");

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
      hasSolution: hasWorkInProgress,
      hasRelatedProduct,
      solutionStatus,
      createdAt: n.createdAt.toISOString(),
      rank: rankBySlug.get(n.slug)?.rank ?? null,
      rankScore: rankBySlug.get(n.slug)?.score ?? 0,
    };
  });
  return NextResponse.json({ needs });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "برای ثبت نیاز ابتدا وارد شو." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<NeedSubmission>;
  if (!body.title || !body.description) {
    return NextResponse.json({ message: "عنوان و توضیح نیاز را کامل کن." }, { status: 400 });
  }

  const need = await dbCreateNeed(body as NeedSubmission, user.id);
  return NextResponse.json(
    { ok: true, slug: need.slug, message: "نیاز ثبت شد و برای بررسی ارسال شد." },
    { status: 201 }
  );
}
