import { NextResponse } from "next/server";
import { dbUpdateCampaign, dbDeleteCampaign } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { title?: string; subtitle?: string; description?: string; category?: string; giftStatus?: string };
  const result = await dbUpdateCampaign(slug, userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbDeleteCampaign(slug, userId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
