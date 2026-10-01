import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  archiveGrowthTool,
  createGrowthTool,
  getGrowthToolsForManager,
  GrowthToolError,
  isGrowthToolName,
  markGrowthFeedbackSeenForManager,
  updateGrowthTool,
} from "@/lib/revenue/growth-tools";

export const dynamic = "force-dynamic";

function errorResponse(error: unknown) {
  if (error instanceof GrowthToolError) {
    return NextResponse.json({ ok: false, code: error.code, message: error.message, ...(error.details ?? {}) }, { status: error.status });
  }
  console.error("[growth-tools-api] failed", error);
  return NextResponse.json({ ok: false, message: "عملیات ابزار رشد ناموفق بود." }, { status: 500 });
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  try {
    return NextResponse.json({ ok: true, ...(await getGrowthToolsForManager(userId, decodeURIComponent((await params).slug))) });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("growth-tools-create", userId, { limit: 30 });
  if (limited) return limited;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const tool = typeof body?.tool === "string" ? body.tool : "";
  if (!body || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "نوع ابزار معتبر نیست." }, { status: 400 });
  try {
    const result = await createGrowthTool({ userId, slug: decodeURIComponent((await params).slug), tool, body });
    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("growth-tools-update", userId, { limit: 60 });
  if (limited) return limited;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";
  const slug = decodeURIComponent((await params).slug);

  if (action === "mark-feedback-seen") {
    try {
      return NextResponse.json({
        ok: true,
        result: await markGrowthFeedbackSeenForManager(userId, slug),
      });
    } catch (error) {
      return errorResponse(error);
    }
  }

  const tool = typeof body?.tool === "string" ? body.tool : "";
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!body || !id || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "درخواست معتبر نیست." }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, result: await updateGrowthTool({ userId, slug, tool, id, body }) });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("growth-tools-archive", userId, { limit: 40 });
  if (limited) return limited;
  const url = new URL(request.url);
  const tool = url.searchParams.get("tool") ?? "";
  const id = url.searchParams.get("id")?.trim() ?? "";
  if (!id || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "درخواست معتبر نیست." }, { status: 400 });
  try {
    return NextResponse.json({ ok: true, result: await archiveGrowthTool({ userId, slug: decodeURIComponent((await params).slug), tool, id }) });
  } catch (error) { return errorResponse(error); }
}
