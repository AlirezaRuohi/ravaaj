import { NextResponse } from "next/server";
import { dbGetCampaignDiscussions, dbAddCampaignDiscussion } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const discussions = await dbGetCampaignDiscussions(slug, userId ?? undefined);
  return NextResponse.json({ discussions, loggedIn: Boolean(userId) });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { question?: string; tag?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });

  const result = await dbAddCampaignDiscussion(slug, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ discussion: result.data }, { status: 201 });
}
