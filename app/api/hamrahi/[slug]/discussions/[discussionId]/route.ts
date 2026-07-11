import { NextResponse } from "next/server";
import { dbUpdateDiscussion, dbDeleteDiscussion } from "@/lib/data/products";
import { dbCampaignDiscussionMatches } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { question?: string };
  const result = await dbUpdateDiscussion(userId, discussionId, body.question ?? "");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
  const result = await dbDeleteDiscussion(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
