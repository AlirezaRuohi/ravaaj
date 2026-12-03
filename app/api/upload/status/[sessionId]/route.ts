import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getUploadSession } from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";
import { finalizeManagedUpload } from "@/lib/media/finalize-upload";
import { recoverStaleUploadSession } from "@/lib/media/upload-recovery";
import { reconcileExpiredUploadSession, uploadIsAwaitingExpiredGrant } from "@/lib/media/open-uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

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
  let found = await getUploadSession(sessionId);
  if (!found || found.userId !== userId) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  if (uploadIsAwaitingExpiredGrant(found)) {
    try {
      await reconcileExpiredUploadSession(sessionId, userId);
      const refreshed = await getUploadSession(sessionId);
      if (refreshed?.userId === userId) found = refreshed;
    } catch (error) {
      console.warn("The expired upload could not be checked", error);
    }
  }

  const recovered = await recoverStaleUploadSession(found, {
    finalize: () => finalizeManagedUpload(request, userId, sessionId),
    refresh: () => getUploadSession(sessionId),
  });
  const session = recovered.session;
  if (recovered.failure && !["completed", "rejected", "failed"].includes(session.status)) {
    return NextResponse.json(
      {
        ok: false,
        sessionId,
        status: session.status,
        terminal: false,
        expectedBytes: session.expectedBytes,
        createdAt: new Date(session.createdAt).toISOString(),
        updatedAt: new Date(session.updatedAt).toISOString(),
        code: recovered.failure.code,
        message: recovered.failure.message,
        retryable: recovered.failure.retryable,
      },
      {
        status: 503,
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
