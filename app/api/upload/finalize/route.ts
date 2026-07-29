import { del, get } from "@vercel/blob";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  savePreparedMediaUpload,
} from "@/lib/admin/media-management";
import {
  type BlobAuthOptions,
  requirePrivateBlobCommandOptions,
} from "@/lib/media/blob-config";
import { prepareMediaUpload } from "@/lib/media/prepare-media-upload";
import {
  abortUploadSession,
  acquireUploadFinalizeLock,
  completeUploadSession,
  getUploadSession,
  markUploadSessionFinalizing,
  markUploadSessionUploaded,
  releaseUploadFinalizeLock,
} from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";
import { consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...init?.headers },
  });
}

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

async function deleteIncomingBlob(
  pathname: string,
  auth: BlobAuthOptions,
) {
  try {
    await del(pathname, { ...auth });
    return true;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/404|not found/i.test(message)) return true;
    console.warn("Incoming Blob deletion failed; quota reservation retained", error);
    return false;
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return json({ ok: false, message: "Origin درخواست معتبر نیست." }, { status: 403 });
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return json({ ok: false, message: "برای تکمیل آپلود ابتدا وارد شو." }, { status: 401 });
  }

  const [userLimit, ipLimit] = await Promise.all([
    consumeRateLimit({
      namespace: "media-finalize-user",
      identifier: userId,
      limit: 40,
      windowSeconds: 60 * 60,
    }),
    consumeRateLimit({
      namespace: "media-finalize-ip",
      identifier: getClientIp(request),
      limit: 100,
      windowSeconds: 60 * 60,
    }),
  ]);
  const denied = [userLimit, ipLimit].find((item) => !item.allowed);
  if (denied) {
    return json(
      { ok: false, message: "تعداد درخواست‌های تکمیل آپلود زیاد است." },
      {
        status: 429,
        headers: { "Retry-After": String(denied.retryAfter) },
      },
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { sessionId?: unknown }
    | null;
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  if (!isValidUploadSessionId(sessionId)) {
    return json({ ok: false, message: "شناسه جلسه آپلود معتبر نیست." }, { status: 400 });
  }

  const initialSession = await getUploadSession(sessionId);
  if (!initialSession || initialSession.userId !== userId) {
    return json({ ok: false, message: "جلسه آپلود پیدا نشد." }, { status: 404 });
  }
  if (initialSession.status === "completed" && initialSession.result) {
    return json(initialSession.result, { status: 200 });
  }
  if (initialSession.status === "aborted") {
    return json({ ok: false, message: "این جلسه آپلود لغو شده است." }, { status: 410 });
  }

  const lock = await acquireUploadFinalizeLock(sessionId);
  if (!lock) {
    return json(
      { ok: false, message: "تکمیل همین آپلود در درخواست دیگری در حال اجرا است." },
      { status: 409, headers: { "Retry-After": "3" } },
    );
  }

  const privateBlobOptions = requirePrivateBlobCommandOptions();
  try {
    const session = await getUploadSession(sessionId);
    if (!session || session.userId !== userId) {
      return json({ ok: false, message: "جلسه آپلود پیدا نشد." }, { status: 404 });
    }
    if (session.status === "completed" && session.result) {
      return json(session.result, { status: 200 });
    }
    await markUploadSessionFinalizing(sessionId);
    const blobResult = await get(session.pathname, {
      access: "private",
      ...privateBlobOptions,
      useCache: false,
      abortSignal: AbortSignal.timeout(60_000),
    });
    if (!blobResult || blobResult.statusCode !== 200) {
      await markUploadSessionUploaded({
        id: sessionId,
        pathname: session.pathname,
        url: session.blob?.url ?? "",
        contentType: session.mimeType,
      });
      return json(
        { ok: false, message: "فایل هنوز در فضای قرنطینه کامل نشده است." },
        { status: 409, headers: { "Retry-After": "3" } },
      );
    }

    const actualType = blobResult.blob.contentType.split(";", 1)[0]?.trim().toLowerCase();
    const exactMatch =
      blobResult.blob.pathname === session.pathname &&
      blobResult.blob.size === session.expectedBytes &&
      actualType === session.mimeType;
    if (!exactMatch) {
      const deleted = await deleteIncomingBlob(session.pathname, privateBlobOptions);
      if (!deleted) {
        return json(
          {
            ok: false,
            message: "فایل نامعتبر است اما حذف قرنطینه کامل نشد؛ رزرو سهمیه حفظ شد.",
          },
          { status: 503 },
        );
      }
      await abortUploadSession(sessionId, { lifecycleLock: lock });
      return json(
        {
          ok: false,
          message: "اندازه، مسیر یا نوع واقعی فایل با رزرو اولیه سازگار نیست؛ فایل حذف شد.",
        },
        { status: 400 },
      );
    }

    const sourceBuffer = Buffer.from(
      await new Response(blobResult.stream).arrayBuffer(),
    );
    if (sourceBuffer.length !== session.expectedBytes) {
      const deleted = await deleteIncomingBlob(session.pathname, privateBlobOptions);
      if (!deleted) {
        return json(
          {
            ok: false,
            message: "محتوای فایل نامعتبر است اما حذف قرنطینه کامل نشد؛ رزرو سهمیه حفظ شد.",
          },
          { status: 503 },
        );
      }
      await abortUploadSession(sessionId, { lifecycleLock: lock });
      return json(
        { ok: false, message: "اندازه محتوای خوانده‌شده معتبر نیست؛ فایل حذف شد." },
        { status: 400 },
      );
    }

    const sourceFile = new File([Uint8Array.from(sourceBuffer)], session.originalName, {
      type: session.mimeType,
      lastModified: session.createdAt,
    });
    const prepared = await prepareMediaUpload(sourceFile, { production: true });
    if (!prepared.ok) {
      const deleted = await deleteIncomingBlob(session.pathname, privateBlobOptions);
      if (!deleted) {
        return json(
          {
            ok: false,
            message: `${prepared.error} حذف فایل قرنطینه کامل نشد و رزرو سهمیه حفظ شد.`,
          },
          { status: 503 },
        );
      }
      await abortUploadSession(sessionId, { lifecycleLock: lock });
      return json({ ok: false, message: prepared.error }, { status: prepared.status });
    }

    const saved = await savePreparedMediaUpload(
      prepared.data,
      session.metadata,
      {
        userId,
        uploadedByType: "user",
        ipAddress: getClientIp(request),
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
    );
    if (!saved.ok) {
      await markUploadSessionUploaded({
        id: sessionId,
        pathname: session.pathname,
        url: blobResult.blob.url,
        contentType: blobResult.blob.contentType,
      });
      return json({ ok: false, message: saved.error }, { status: saved.status });
    }

    const responseBody = {
      ok: true,
      message: saved.message ?? "فایل پردازش و ذخیره شد.",
      url: saved.data.url,
      name: saved.data.originalName ?? saved.data.title,
      size: saved.data.size,
      kind: saved.data.assetType ?? saved.data.kind,
      media: saved.data,
    };

    const completed = await completeUploadSession({
      id: sessionId,
      actualBytes: blobResult.blob.size,
      result: responseBody,
    });
    if (!completed) {
      return json(
        {
          ok: false,
          message: "ثبت سهمیه نهایی نشد؛ دوباره تکمیل آپلود را اجرا کن.",
        },
        { status: 500 },
      );
    }

    await del(session.pathname, { ...privateBlobOptions }).catch((error) => {
      console.warn("Incoming Blob deletion deferred to sweep", error);
    });
    return json(responseBody, { status: saved.status ?? 200 });
  } catch (error) {
    console.error("Secure media finalize failed", error);
    return json(
      { ok: false, message: "پردازش نهایی فایل کامل نشد؛ فایل در قرنطینه باقی ماند." },
      { status: 500 },
    );
  } finally {
    await releaseUploadFinalizeLock(sessionId, lock);
  }
}
