import { NextResponse } from "next/server";
import {
  dbAddCampaignContent,
  dbGetCampaignContent,
  dbRemoveCampaignContent,
  dbReorderCampaignContent,
  dbUpdateCampaignContent,
  type CampaignContentKind,
} from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

function validKind(value: unknown): value is CampaignContentKind {
  return value === "roadmap" || value === "faq" || value === "media";
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const content = await dbGetCampaignContent(slug, userId, Boolean(admin));
  return NextResponse.json(content);
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!validKind(body.kind)) return NextResponse.json({ error: "نوع محتوا نامعتبر است." }, { status: 400 });
  const result = await dbAddCampaignContent(slug, userId, body.kind, body as never);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, item: result.item });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; id?: unknown };
  if (!validKind(body.kind) || !String(body.id ?? "").trim()) return NextResponse.json({ error: "ورودی نامعتبر است." }, { status: 400 });
  const result = await dbRemoveCampaignContent(slug, userId, body.kind, String(body.id));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!validKind(body.kind) || !String(body.id ?? "").trim()) return NextResponse.json({ error: "ورودی نامعتبر است." }, { status: 400 });
  const result = await dbUpdateCampaignContent(slug, userId, body.kind, String(body.id), body as never);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, item: result.item });
}


export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; ids?: unknown };
  if (!validKind(body.kind) || !Array.isArray(body.ids)) return NextResponse.json({ error: "ترتیب محتوا معتبر نیست." }, { status: 400 });
  const result = await dbReorderCampaignContent(slug, userId, body.kind, body.ids.map(String));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
