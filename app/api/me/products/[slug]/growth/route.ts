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

function requestedWorkspaceId(request: Request) {
  return new URL(request.url).searchParams.get("workspaceId")?.trim() || null;
}

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

function errorResponse(error: unknown) {
  if (error instanceof GrowthToolError) {
    return privateJson({ ok: false, code: error.code, message: error.message, ...(error.details ?? {}) }, error.status);
  }
  console.error("[growth-tools-api] failed", error);
  return privateJson({ ok: false, message: "عملیات ابزار رشد ناموفق بود." }, 500);
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  try {
    return privateJson({
      ok: true,
      ...(await getGrowthToolsForManager(
        userId,
        decodeURIComponent((await params).slug),
        requestedWorkspaceId(request),
      )),
    });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-create", userId, { limit: 30 });
  if (limited) return limited;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const tool = typeof body?.tool === "string" ? body.tool : "";
  if (!body || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "نوع ابزار معتبر نیست." }, { status: 400 });
  try {
    const result = await createGrowthTool({
      userId,
      slug: decodeURIComponent((await params).slug),
      tool,
      body,
      requestedWorkspaceId: requestedWorkspaceId(request),
    });
    return privateJson({ ok: true, result }, 201);
  } catch (error) { return errorResponse(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-update", userId, { limit: 60 });
  if (limited) return limited;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = typeof body?.action === "string" ? body.action : "";
  const slug = decodeURIComponent((await params).slug);

  if (action === "mark-feedback-seen") {
    try {
      return NextResponse.json({
        ok: true,
        result: await markGrowthFeedbackSeenForManager(userId, slug, requestedWorkspaceId(request)),
      });
    } catch (error) {
      return errorResponse(error);
    }
  }

  const tool = typeof body?.tool === "string" ? body.tool : "";
  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!body || !id || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "درخواست معتبر نیست." }, { status: 400 });
  try {
    return privateJson({
      ok: true,
      result: await updateGrowthTool({
        userId,
        slug,
        tool,
        id,
        body,
        requestedWorkspaceId: requestedWorkspaceId(request),
      }),
    });
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-archive", userId, { limit: 40 });
  if (limited) return limited;
  const url = new URL(request.url);
  const tool = url.searchParams.get("tool") ?? "";
  const id = url.searchParams.get("id")?.trim() ?? "";
  if (!id || !isGrowthToolName(tool)) return NextResponse.json({ ok: false, message: "درخواست معتبر نیست." }, { status: 400 });
  try {
    return privateJson({
      ok: true,
      result: await archiveGrowthTool({
        userId,
        slug: decodeURIComponent((await params).slug),
        tool,
        id,
        requestedWorkspaceId: requestedWorkspaceId(request),
      }),
    });
  } catch (error) { return errorResponse(error); }
}
