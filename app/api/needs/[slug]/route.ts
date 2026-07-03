import { NextResponse } from "next/server";
import { dbUpdateNeed, dbDeleteNeed, dbGetNeedDetailBySlug } from "@/lib/data/needs";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const need = await dbGetNeedDetailBySlug(slug);
  if (!need) return NextResponse.json({ error: "Need not found" }, { status: 404 });
  return NextResponse.json({ need });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { title?: string; description?: string; category?: string; coverUrl?: string };
  const result = await dbUpdateNeed(slug, userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const result = await dbDeleteNeed(slug, userId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
