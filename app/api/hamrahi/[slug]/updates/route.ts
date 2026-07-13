import { NextResponse } from "next/server";
import { dbListCampaignUpdates, dbMutateCampaignSubcontent } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

async function updateWriteLimit(userId: string) {
  return authenticatedWriteRateLimit("campaign-updates", userId, { limit: 60 });
}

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
  const limited = await updateWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { id?: string; title?: string; body?: string; sortOrder?: number };
  if (!body.id) return NextResponse.json({ error: "شناسه آپدیت لازم است." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "update.update", id: body.id, item: body });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result }, { status: result.pendingReview ? 202 : 200 });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await updateWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { id?: string };
  if (!body.id) return NextResponse.json({ error: "شناسه آپدیت لازم است." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "update.remove", id: body.id });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result }, { status: result.pendingReview ? 202 : 200 });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await updateWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { title?: string; body?: string };
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "update.add", item: body });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result }, { status: result.pendingReview ? 202 : 200 });
}

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await updateWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
  if (!Array.isArray(body.ids)) return NextResponse.json({ error: "ترتیب آپدیت‌ها معتبر نیست." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "update.reorder", ids: body.ids.map(String) });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result }, { status: result.pendingReview ? 202 : 200 });
}
