import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { del } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import {
  abortUploadSession,
  acquireUploadFinalizeLock,
  getUploadSession,
  releaseUploadFinalizeLock,
} from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";
import { deleteSupabaseStorageObject, mediaStorageProvider } from "@/lib/media/supabase-storage";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 4096;

export const dynamic = "force-dynamic";

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
  const sessionId = typeof bodyResult.value.sessionId === "string" ? bodyResult.value.sessionId : "";
  if (!isValidUploadSessionId(sessionId)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const lifecycleLock = await acquireUploadFinalizeLock(sessionId);
  if (!lifecycleLock) {
    return NextResponse.json(
      { ok: false, message: "این آپلود در حال نهایی‌سازی است و فعلاً لغو نمی‌شود." },
      { status: 409, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const session = await getUploadSession(sessionId);
    if (!session || session.userId !== userId) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }
    if (session.status === "completed") {
      return NextResponse.json(
        { ok: false, message: "آپلود قبلاً نهایی شده است." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    try {
      if (mediaStorageProvider() === "supabase-storage") {
        await deleteSupabaseStorageObject("private", session.pathname);
      } else {
        const privateBlobOptions = requirePrivateBlobCommandOptions();
        await del(session.pathname, { ...privateBlobOptions });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!/404|not found/i.test(message)) {
        return NextResponse.json(
          { ok: false, message: "حذف فایل قرنطینه کامل نشد؛ رزرو سهمیه حفظ شد." },
          { status: 503, headers: { "Cache-Control": "no-store" } },
        );
      }
    }
    const aborted = await abortUploadSession(sessionId, {
      lifecycleLock,
    });
    return NextResponse.json(
      { ok: aborted },
      {
        status: aborted ? 200 : 409,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } finally {
    await releaseUploadFinalizeLock(sessionId, lifecycleLock);
  }
}
