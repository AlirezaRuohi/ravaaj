import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbDeleteDiscussion, dbProductDiscussionMatches, dbUpdateDiscussion } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-discussion-edit", userId);
  if (limited) return limited;
  if (!(await dbProductDiscussionMatches(slug, discussionId))) {
    return NextResponse.json({ error: "گفت‌وگو متعلق به این محصول نیست." }, { status: 404 });
  }

  const body = (await request.json().catch(() => ({}))) as { question?: string };
  const result = await dbUpdateDiscussion(userId, discussionId, body.question ?? "");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });

  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-discussion-delete", userId, { limit: 30 });
  if (limited) return limited;
  if (!(await dbProductDiscussionMatches(slug, discussionId))) {
    return NextResponse.json({ error: "گفت‌وگو متعلق به این محصول نیست." }, { status: 404 });
  }

  const result = await dbDeleteDiscussion(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });

  });
}
