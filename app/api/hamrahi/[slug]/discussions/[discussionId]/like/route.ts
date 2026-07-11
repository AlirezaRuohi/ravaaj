import { NextResponse } from "next/server";
import { dbToggleDiscussionLike } from "@/lib/data/products";
import { dbCampaignDiscussionMatches } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای لایک ابتدا وارد شو." }, { status: 401 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
  const result = await dbToggleDiscussionLike(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, liked: result.liked, likes: result.likes });
}
