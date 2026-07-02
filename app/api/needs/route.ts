import { NextResponse } from "next/server";
import { dbCreateNeed, dbListNeeds, type NeedSubmission } from "@/lib/data/needs";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// فهرستِ نیازهای منتشر/تأییدشده برای صفحهٔ عمومی /needs (تا نیازهای ساخته‌شده دیده شوند).
export async function GET() {
  const rows = await dbListNeeds();
  const needs = rows.map((n) => {
    const meta = (n.metadata ?? {}) as Record<string, unknown>;
    return {
      slug: n.slug,
      title: n.title,
      description: n.description,
      category: n.category ?? null,
      cover: (meta.cover as string) || (meta.image as string) || null,
      supportCount: n.wantsCount,
      readyCount: n.testersCount,
      collectedAmount: n.collectedAmount,
      hasSolution: Boolean(n.solution || n.stage),
      createdAt: n.createdAt.toISOString(),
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
