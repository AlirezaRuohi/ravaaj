import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { normalizeBlogSlug } from "@/lib/blog/article-store";
import { articlePublicWhere } from "@/lib/blog/article-workflow";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { decodeDateIdCursor, descDateIdWhere, encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";

export const dynamic = "force-dynamic";
const pageSize = 20;
const headers = { "Cache-Control": "private, no-store" };
type Context = { params: Promise<{ slug: string }> };

function unavailable(error: unknown, operation: "list" | "submit") {
  const schemaPending = isDatabaseSchemaDriftError(error);
  console.error("[blog:comments] " + operation + " failed", { schemaPending, error });
  return NextResponse.json({
    code: schemaPending ? "ARTICLE_COMMENTS_SCHEMA_PENDING" : "ARTICLE_COMMENTS_UNAVAILABLE",
    message: operation === "list" ? "دریافت دیدگاه‌ها انجام نشد. دوباره تلاش کن." : "ثبت دیدگاه انجام نشد. دوباره تلاش کن.",
  }, { status: 503, headers });
}

export async function GET(request: Request, { params }: Context) {
  try {
    const slug = normalizeBlogSlug((await params).slug);
    const article = await prisma.article.findFirst({ where: { slug, ...articlePublicWhere() }, select: { id: true } });
    if (!article) return NextResponse.json({ message: "مقاله پیدا نشد." }, { status: 404, headers });
    const cursor = decodeDateIdCursor(new URL(request.url).searchParams.get("cursor"));
    const rows = await prisma.discussion.findMany({
      where: { articleId: article.id, article: { is: articlePublicWhere() }, moderationStatus: "published", deletedAt: null, ...(cursor ? descDateIdWhere(cursor) : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: pageSize + 1,
      select: { id: true, userName: true, question: true, createdAt: true },
    });
    const page = rows.slice(0, pageSize);
    return NextResponse.json({
      comments: page.map((row) => ({ id: row.id, name: row.userName || "کاربر رواج", text: row.question, createdAt: row.createdAt.toISOString() })),
      nextCursor: rows.length > pageSize ? encodeDateIdCursor(page[page.length - 1]) : null,
    }, { headers });
  } catch (error) {
    return unavailable(error, "list");
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "برای ثبت دیدگاه، ابتدا وارد حساب کاربری رواج شو." }, { status: 401, headers });
    const body = await readBoundedJsonObject(request, 16 * 1024);
    if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status, headers });
    if (!isValidTextInput(body.value.text, { min: 3, max: 1000, multiline: true })) return NextResponse.json({ message: "متن دیدگاه باید بین ۳ تا ۱۰۰۰ نویسه باشد." }, { status: 400, headers });
    const limit = await consumeRateLimit({ namespace: "article-comment-user", identifier: userId, limit: 10, windowSeconds: 600 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
    const slug = normalizeBlogSlug((await params).slug);
    const article = await prisma.article.findFirst({ where: { slug, ...articlePublicWhere() }, select: { id: true } });
    if (!article) return NextResponse.json({ message: "مقاله پیدا نشد." }, { status: 404, headers });
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, username: true } });
    if (!user) return NextResponse.json({ message: "ابتدا وارد حساب کاربری شو." }, { status: 401, headers });
    await prisma.discussion.create({ data: {
      articleId: article.id, userId, userName: user.name || user.username || "کاربر رواج",
      userRole: "کاربر", question: (body.value.text as string).trim(), tag: "دیدگاه مقاله", moderationStatus: "pending_review",
    }, select: { id: true } });
    return NextResponse.json({ message: "دیدگاهت ثبت شد و پس از تأیید منتشر می‌شود." }, { status: 201, headers });
  } catch (error) {
    return unavailable(error, "submit");
  }
}
