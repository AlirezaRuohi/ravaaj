import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getUploadSession } from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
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
  const session = await getUploadSession(sessionId);
  if (!session || session.userId !== userId) {
    return NextResponse.json({ ok: false }, { status: 404 });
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
