import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbGetCampaignContent, dbMutateCampaignSubcontent, type CampaignContentKind } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

function validKind(value: unknown): value is CampaignContentKind {
  return value === "roadmap" || value === "faq" || value === "media";
}

async function contentWriteLimit(userId: string) {
  return authenticatedWriteRateLimit("campaign-content", userId, { limit: 60 });
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const content = await dbGetCampaignContent(slug, userId, Boolean(admin));
  return NextResponse.json(content);
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await contentWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!validKind(body.kind)) return NextResponse.json({ error: "نوع محتوا نامعتبر است." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "content.add", kind: body.kind, item: body });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, message: result.pendingReview ? "تغییر برای بررسی ادمین ارسال شد." : undefined }, { status: result.pendingReview ? 202 : 200 });

  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await contentWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; id?: unknown };
  if (!validKind(body.kind) || !String(body.id ?? "").trim()) return NextResponse.json({ error: "ورودی نامعتبر است." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "content.remove", kind: body.kind, id: String(body.id) });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, message: result.pendingReview ? "حذف برای بررسی ادمین ارسال شد." : undefined }, { status: result.pendingReview ? 202 : 200 });

  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await contentWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!validKind(body.kind) || !String(body.id ?? "").trim()) return NextResponse.json({ error: "ورودی نامعتبر است." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "content.update", kind: body.kind, id: String(body.id), item: body });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, message: result.pendingReview ? "ویرایش برای بررسی ادمین ارسال شد." : undefined }, { status: result.pendingReview ? 202 : 200 });

  });
}

export async function PUT(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await contentWriteLimit(userId);
  if (limited) return limited;
  const body = (await request.json().catch(() => ({}))) as { kind?: unknown; ids?: unknown };
  if (!validKind(body.kind) || !Array.isArray(body.ids)) return NextResponse.json({ error: "ترتیب محتوا معتبر نیست." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, { operation: "content.reorder", kind: body.kind, ids: body.ids.map(String) });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, message: result.pendingReview ? "ترتیب جدید برای بررسی ادمین ارسال شد." : undefined }, { status: result.pendingReview ? 202 : 200 });

  });
}
