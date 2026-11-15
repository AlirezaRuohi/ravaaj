import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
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
  const raw = new URL(request.url).searchParams.get("workspaceId");
  if (raw === null) return null;
  if (!isValidTextInput(raw, { min: 1, max: 100 }) || raw !== raw.trim()) {
    throw new GrowthToolError("INVALID_INPUT", "شناسه فضای کاری معتبر نیست.", 400);
  }
  return raw;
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
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-create", userId, { limit: 30 });
  if (limited) return limited;
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const tool = typeof body.tool === "string" ? body.tool : "";
  if (!isGrowthToolName(tool)) return privateJson({ ok: false, message: "نوع ابزار معتبر نیست." }, 400);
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

  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-update", userId, { limit: 60 });
  if (limited) return limited;
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const action = typeof body.action === "string" ? body.action : "";
  const slug = decodeURIComponent((await params).slug);

  if (action === "mark-feedback-seen") {
    if (Object.keys(body).some((key) => key !== "action")) return privateJson({ ok: false, message: "درخواست معتبر نیست." }, 400);
    try {
      return NextResponse.json({
        ok: true,
        result: await markGrowthFeedbackSeenForManager(userId, slug, requestedWorkspaceId(request)),
      });
    } catch (error) {
      return errorResponse(error);
    }
  }

  const tool = typeof body.tool === "string" ? body.tool : "";
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!isValidTextInput(id, { min: 1, max: 128 }) || !isGrowthToolName(tool)) return privateJson({ ok: false, message: "درخواست معتبر نیست." }, 400);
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

  });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limited = await authenticatedWriteRateLimit("growth-tools-archive", userId, { limit: 40 });
  if (limited) return limited;
  const url = new URL(request.url);
  const tool = url.searchParams.get("tool") ?? "";
  const id = url.searchParams.get("id")?.trim() ?? "";
  if (!isValidTextInput(id, { min: 1, max: 128 }) || !isGrowthToolName(tool)) return privateJson({ ok: false, message: "درخواست معتبر نیست." }, 400);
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

  });
}
