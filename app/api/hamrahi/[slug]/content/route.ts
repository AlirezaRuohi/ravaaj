import { NextResponse } from "next/server";
import { dbGetCampaignContent, dbAddCampaignContent, dbRemoveCampaignContent, dbUpdateCampaignContent } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const content = await dbGetCampaignContent(slug, userId);
  return NextResponse.json(content);
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { kind?: "roadmap" | "faq"; title?: string; description?: string; status?: string; q?: string; a?: string };
  if (body.kind !== "roadmap" && body.kind !== "faq") return NextResponse.json({ error: "نوع نامعتبر." }, { status: 400 });
  const result = await dbAddCampaignContent(slug, userId, body.kind, body as never);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, item: result.item });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { kind?: "roadmap" | "faq"; id?: string };
  if ((body.kind !== "roadmap" && body.kind !== "faq") || !body.id) return NextResponse.json({ error: "ورودی نامعتبر." }, { status: 400 });
  const result = await dbRemoveCampaignContent(slug, userId, body.kind, body.id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { kind?: "roadmap" | "faq"; id?: string; title?: string; description?: string; status?: string; plannedAt?: string; actualAt?: string; sortOrder?: number; q?: string; a?: string };
  if ((body.kind !== "roadmap" && body.kind !== "faq") || !body.id) return NextResponse.json({ error: "ورودی نامعتبر است." }, { status: 400 });
  const result = await dbUpdateCampaignContent(slug, userId, body.kind, body.id, body as never);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, item: result.item });
}
