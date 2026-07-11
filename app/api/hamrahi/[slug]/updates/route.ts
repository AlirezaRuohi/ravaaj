import { NextResponse } from "next/server";
import { dbListCampaignUpdates, dbAddCampaignUpdate, dbUpdateCampaignUpdate, dbDeleteCampaignUpdate, dbReorderCampaignUpdates } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const updates = await dbListCampaignUpdates(slug, userId, Boolean(admin));
  return NextResponse.json({ updates });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { id?: string; title?: string; body?: string; sortOrder?: number };
  if (!body.id) return NextResponse.json({ error: "شناسه آپدیت لازم است." }, { status: 400 });
  const result = await dbUpdateCampaignUpdate(slug, userId, body.id, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, update: result.update });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return NextResponse.json({ error: "شناسه آپدیت لازم است." }, { status: 400 });
  const result = await dbDeleteCampaignUpdate(slug, userId, body.id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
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

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  if (!Array.isArray(body.ids)) return NextResponse.json({ error: "ترتیب آپدیت‌ها معتبر نیست." }, { status: 400 });
  const result = await dbReorderCampaignUpdates(slug, userId, body.ids.map(String));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
