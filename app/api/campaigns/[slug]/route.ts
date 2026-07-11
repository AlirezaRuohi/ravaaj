import { NextResponse } from "next/server";
import { dbDeleteCampaign, dbGetCampaignForOwner, dbUpdateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbGetCampaignForOwner(decodeSlug(rawSlug), userId);
  if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
  return NextResponse.json(result);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Partial<CampaignSubmission> & { giftStatus?: string };
  const result = await dbUpdateCampaign(decodeSlug(rawSlug), userId, body);
  if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, slug: result.slug });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbDeleteCampaign(decodeSlug(rawSlug), userId);
  if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
