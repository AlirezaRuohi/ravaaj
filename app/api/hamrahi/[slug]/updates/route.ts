import { NextResponse } from "next/server";
import { dbListCampaignUpdates, dbAddCampaignUpdate } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const updates = await dbListCampaignUpdates(slug, userId);
  return NextResponse.json({ updates });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { title?: string; body?: string };
  const result = await dbAddCampaignUpdate(slug, userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, update: result.update });
}
