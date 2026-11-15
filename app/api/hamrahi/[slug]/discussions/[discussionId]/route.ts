import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbUpdateDiscussion, dbDeleteDiscussion } from "@/lib/data/products";
import { dbCampaignDiscussionMatches } from "@/lib/data/campaigns";
import { dbGetCampaignAccess } from "@/lib/data/campaign-access";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

async function assertEditable(slug: string, userId: string) {
  const access = await dbGetCampaignAccess(slug, { userId });
  return access.canInteract;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("campaign-discussion-edit", userId);
  if (limited) return limited;
  if (!(await assertEditable(slug, userId))) return NextResponse.json({ message: "گفت‌وگوهای این همراهی در حالت فقط‌خواندنی هستند." }, { status: 409 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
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
  const limited = await authenticatedWriteRateLimit("campaign-discussion-delete", userId, { limit: 30 });
  if (limited) return limited;
  if (!(await assertEditable(slug, userId))) return NextResponse.json({ message: "گفت‌وگوهای این همراهی در حالت فقط‌خواندنی هستند." }, { status: 409 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
  const result = await dbDeleteDiscussion(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });

  });
}
