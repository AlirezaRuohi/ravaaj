import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getUploadSession, type SecureUploadSession } from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const RECOVERY_STALE_MS = 10_000;
const LOST_UPLOAD_MS = 5 * 60_000;

type RecoveryFailure = {
  code: string;
  message: string;
  retryable: boolean;
};

function sessionAgeMs(session: SecureUploadSession) {
  const updated = new Date(session.updatedAt).getTime();
  return Number.isFinite(updated) ? Math.max(0, Date.now() - updated) : Infinity;
}

async function recoverStaleSession(
  request: Request,
  session: SecureUploadSession,
): Promise<{ session: SecureUploadSession; failure?: RecoveryFailure }> {
  if (
    !["uploaded", "queued", "processing"].includes(session.status) ||
    !["image", "video"].includes(session.metadata.kind) ||
    sessionAgeMs(session) < RECOVERY_STALE_MS
  ) {
    return { session };
  }

  const headers = new Headers({ "Content-Type": "application/json" });
  const cookie = request.headers.get("cookie");
  const userAgent = request.headers.get("user-agent");
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (cookie) headers.set("cookie", cookie);
  if (userAgent) headers.set("user-agent", userAgent);
  if (forwardedFor) headers.set("x-forwarded-for", forwardedFor);
  headers.set("x-rawag-upload-recovery", "status-poll");

  try {
    const response = await fetch(new URL("/api/upload/finalize", request.url), {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers,
      body: JSON.stringify({ sessionId: session.id }),
      signal: AbortSignal.timeout(240_000),
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    const refreshed = await getUploadSession(session.id);
    const current = refreshed && refreshed.userId === session.userId ? refreshed : session;

    if (response.ok || response.status === 409 && body.code === "busy") {
      return { session: current };
    }
    if (response.status === 429) {
      return { session: current };
    }

    const code = typeof body.code === "string" ? body.code : "finalize_failed";
    const message =
      typeof body.message === "string"
        ? body.message
        : "تکمیل ثبت فایل ناموفق بود؛ دوباره فایل را انتخاب کن.";

    if (
      code === "upload_not_visible" &&
      sessionAgeMs(session) < LOST_UPLOAD_MS
    ) {
      return { session: current };
    }

    return {
      session: current,
      failure: {
        code,
        message,
        retryable: body.retryable !== false,
      },
    };
  } catch (error) {
    console.warn(
      "Upload status recovery failed",
      error instanceof Error ? error.message : error,
    );
    return {
      session,
      failure: {
        code: "recovery_network_failed",
        message: "ارتباط مرحله نهایی ثبت فایل قطع شد؛ دوباره تلاش کن.",
        retryable: true,
      },
    };
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { sessionId: encoded } = await params;
  const sessionId = decodeURIComponent(encoded);
  if (!isValidUploadSessionId(sessionId)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const found = await getUploadSession(sessionId);
  if (!found || found.userId !== userId) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const recovered = await recoverStaleSession(request, found);
  const session = recovered.session;
  if (recovered.failure && !["completed", "rejected", "failed"].includes(session.status)) {
    return NextResponse.json(
      {
        ok: false,
        sessionId,
        status: "failed",
        terminal: true,
        expectedBytes: session.expectedBytes,
        createdAt: new Date(session.createdAt).toISOString(),
        updatedAt: new Date(session.updatedAt).toISOString(),
        code: recovered.failure.code,
        message: recovered.failure.message,
        retryable: recovered.failure.retryable,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  }

  const terminal = ["completed", "rejected", "failed"].includes(session.status);
  return NextResponse.json(
    {
      ok: session.status !== "rejected" && session.status !== "failed",
      sessionId,
      status: session.status,
      terminal,
      expectedBytes: session.expectedBytes,
      createdAt: new Date(session.createdAt).toISOString(),
      updatedAt: new Date(session.updatedAt).toISOString(),
      ...(session.result ?? {}),
      ...(session.error
        ? {
            code: session.error.code ?? "upload_failed",
            message: session.error.message ?? "آپلود کامل نشد.",
          }
        : {}),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
