import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { getSessionUserId } from "@/lib/auth/session";
import { dbAddCreatorDiscussion, dbGetCreatorDiscussions } from "@/lib/data/creator-discussions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const discussions = await dbGetCreatorDiscussions(slug, userId ?? undefined);
  return NextResponse.json({ discussions, loggedIn: Boolean(userId) });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (!isValidTextInput(body.question, { min: 3, max: 1000, multiline: true })
    || (body.tag !== undefined && !isValidTextInput(body.tag, { max: 40 }))) {
    return NextResponse.json({ message: "متن گفت‌وگو یا برچسب آن معتبر نیست." }, { status: 400 });
  }
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "creator-discussion-user", identifier: userId, limit: 10, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddCreatorDiscussion(slug, { question: body.question as string, tag: typeof body.tag === "string" ? body.tag : undefined, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ discussion: result.data }, { status: 201 });
}
