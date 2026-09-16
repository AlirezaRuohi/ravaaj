import { del, get, head } from "@vercel/blob";
import { NextResponse } from "next/server";
import { savePreparedMediaUpload } from "@/lib/admin/media-management";
import { getSessionUserId } from "@/lib/auth/session";
import {
  type BlobAuthOptions,
  requirePrivateBlobCommandOptions,
} from "@/lib/media/blob-config";
import { prepareMediaUpload } from "@/lib/media/prepare-media-upload";
import { enqueueMediaProcessingJob } from "@/lib/media/processing-queue";
import { queueVerifiedUpload } from "@/lib/media/upload-flow";
import {
  acquireUploadFinalizeLock,
  completeUploadSession,
  getUploadSession,
  markUploadSessionUploaded,
  rejectUploadSession,
  releaseUploadFinalizeLock,
  type SecureUploadSession,
} from "@/lib/media/upload-session";
import { isValidUploadSessionId } from "@/lib/media/upload-policy";
import { consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

async function deleteIncomingBlob(pathname: string, auth: BlobAuthOptions) {
  try {
    await del(pathname, { ...auth });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/404|not found/i.test(message)) throw error;
  }
}

async function tryDeleteIncomingBlob(pathname: string, auth: BlobAuthOptions) {
  try {
    await deleteIncomingBlob(pathname, auth);
    return true;
  } catch (error) {
    console.warn("Incoming Blob deletion failed; leaving session recoverable", error);
    return false;
  }
}

async function rejectImageAndDelete(input: {
  session: SecureUploadSession;
  privateBlobOptions: BlobAuthOptions;
  code: string;
  message: string;
  status: number;
}) {
  const deleted = await tryDeleteIncomingBlob(
    input.session.pathname,
    input.privateBlobOptions,
  );
  if (!deleted) {
    return json(
      {
        ok: false,
        code: "incoming_delete_failed",
        message:
          "فایل نامعتبر تشخیص داده شد اما حذف قرنطینه کامل نشد؛ برای جلوگیری از دوباره‌کاری، فایل در وضعیت قابل بررسی باقی ماند.",
      },
      { status: 503 },
    );
  }
  await rejectUploadSession({
    id: input.session.id,
    code: input.code,
    message: input.message,
  });
  return json(
    { ok: false, code: input.code, message: input.message },
    { status: input.status },
  );
}

async function finalizeImageInline(input: {
  request: Request;
  userId: string;
  session: SecureUploadSession;
  privateBlobOptions: BlobAuthOptions;
}) {
  const { request, userId, session, privateBlobOptions } = input;
  const blobResult = await get(session.pathname, {
    access: "private",
    ...privateBlobOptions,
    useCache: false,
    abortSignal: AbortSignal.timeout(30_000),
  });

  if (!blobResult || blobResult.statusCode !== 200) {
    return json(
      {
        ok: false,
        code: "upload_not_visible",
        message: "فایل هنوز در فضای قرنطینه کامل نشده است.",
      },
      { status: 409, headers: { "Retry-After": "3" } },
    );
  }

  const actualType = blobResult.blob.contentType
    .split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  const exactMatch =
    blobResult.blob.pathname === session.pathname &&
    blobResult.blob.size === session.expectedBytes &&
    actualType === session.mimeType;

  if (!exactMatch) {
    return rejectImageAndDelete({
      session,
      privateBlobOptions,
      code: "blob_contract_mismatch",
      message:
        "اندازه، مسیر یا نوع واقعی فایل با رزرو اولیه سازگار نیست؛ فایل حذف شد.",
      status: 400,
    });
  }

  await markUploadSessionUploaded({
    id: session.id,
    pathname: session.pathname,
    url: blobResult.blob.url,
    contentType: blobResult.blob.contentType,
  });

  const sourceBuffer = Buffer.from(
    await new Response(blobResult.stream).arrayBuffer(),
  );
  if (sourceBuffer.length !== session.expectedBytes) {
    return rejectImageAndDelete({
      session,
      privateBlobOptions,
      code: "blob_size_mismatch",
      message: "اندازه محتوای خوانده‌شده معتبر نیست؛ فایل حذف شد.",
      status: 400,
    });
  }

  const sourceFile = new File(
    [Uint8Array.from(sourceBuffer)],
    session.originalName,
    {
      type: session.mimeType,
      lastModified: session.createdAt,
    },
  );
  const prepared = await prepareMediaUpload(sourceFile, { production: true });
  if (!prepared.ok) {
    return rejectImageAndDelete({
      session,
      privateBlobOptions,
      code: "unsafe_image",
      message: prepared.error,
      status: prepared.status,
    });
  }

  const saved = await savePreparedMediaUpload(
    prepared.data,
    { ...session.metadata },
    {
      userId,
      uploadedByType: "user",
      ipAddress: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      uploadSessionId: session.id,
    },
  );
  if (!saved.ok) {
    return json(
      {
        ok: false,
        code: "image_save_failed",
        message: saved.error,
        retryable: saved.status >= 500,
      },
      { status: saved.status },
    );
  }

  const responseBody = {
    ok: true,
    message: saved.message ?? "تصویر پردازش و ذخیره شد.",
    url: saved.data.url,
    name: saved.data.originalName ?? saved.data.title,
    size: saved.data.size,
    kind: saved.data.assetType ?? saved.data.kind,
    media: saved.data,
  };

  const completed = await completeUploadSession({
    id: session.id,
    actualBytes: blobResult.blob.size,
    result: responseBody,
  });
  if (!completed) {
    return json(
      {
        ok: false,
        code: "session_complete_failed",
        message: "تصویر ذخیره شد اما ثبت نهایی جلسه کامل نشد؛ دوباره تلاش کن.",
        retryable: true,
      },
      { status: 500 },
    );
  }

  await deleteIncomingBlob(session.pathname, privateBlobOptions).catch((error) => {
    console.warn("Incoming image cleanup deferred to sweep", error);
  });
  return json(responseBody, { status: saved.status ?? 200 });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return json(
      { ok: false, message: "Origin درخواست معتبر نیست." },
      { status: 403 },
    );
  }
  const userId = await getSessionUserId();
  if (!userId) {
    return json(
      { ok: false, message: "برای تکمیل آپلود ابتدا وارد شو." },
      { status: 401 },
    );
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
      {
        ok: false,
        code: "rate_limit",
        message: "تعداد درخواست‌های تکمیل آپلود زیاد است.",
      },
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
    return json(
      {
        ok: false,
        code: "invalid_session",
        message: "شناسه جلسه آپلود معتبر نیست.",
      },
      { status: 400 },
    );
  }

  const initialSession = await getUploadSession(sessionId);
  if (!initialSession || initialSession.userId !== userId) {
    return json(
      { ok: false, code: "not_found", message: "جلسه آپلود پیدا نشد." },
      { status: 404 },
    );
  }
  if (initialSession.status === "completed" && initialSession.result) {
    return json(initialSession.result, { status: 200 });
  }
  if (initialSession.status === "rejected") {
    return json(
      {
        ok: false,
        code: initialSession.error?.code ?? "rejected",
        message:
          initialSession.error?.message ?? "این آپلود رد یا لغو شده است.",
      },
      { status: 410 },
    );
  }
  if (initialSession.status === "failed") {
    return json(
      {
        ok: false,
        code: "processing_failed",
        message: initialSession.error?.message ?? "پردازش فایل ناموفق بود.",
      },
      { status: 422 },
    );
  }

  const lock = await acquireUploadFinalizeLock(sessionId);
  if (!lock) {
    return json(
      {
        ok: false,
        code: "busy",
        message: "همین آپلود در درخواست دیگری در حال نهایی‌سازی است.",
      },
      { status: 409, headers: { "Retry-After": "2" } },
    );
  }

  try {
    const session = await getUploadSession(sessionId);
    if (!session || session.userId !== userId) {
      return json(
        { ok: false, code: "not_found", message: "جلسه آپلود پیدا نشد." },
        { status: 404 },
      );
    }
    if (session.status === "completed" && session.result) {
      return json(session.result, { status: 200 });
    }

    const privateBlobOptions = requirePrivateBlobCommandOptions();

    // Images are small enough to finish inside the request. Keeping them out of
    // the durable worker queue removes an unnecessary always-on dependency and
    // restores the immediate upload behavior used before the worker migration.
    if (session.metadata.kind === "image") {
      return await finalizeImageInline({
        request,
        userId,
        session,
        privateBlobOptions,
      });
    }

    // Video remains asynchronous because FFprobe/FFmpeg processing is intentionally
    // isolated in the media worker and can exceed a normal request lifetime.
    const queued = await queueVerifiedUpload({
      session,
      inspectIncoming: async (pathname) => {
        try {
          const blob = await head(pathname, {
            ...privateBlobOptions,
            abortSignal: AbortSignal.timeout(8_000),
          });
          return {
            pathname: blob.pathname,
            url: blob.url,
            contentType: blob.contentType,
            size: blob.size,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          if (/404|not found/i.test(message)) return null;
          throw error;
        }
      },
      enqueue: async (current) => {
        await markUploadSessionUploaded({
          id: current.id,
          pathname: current.pathname,
          url: current.blob?.url ?? "",
          contentType: current.mimeType,
        });
        return enqueueMediaProcessingJob({
          sessionId: current.id,
          userId: current.userId,
        });
      },
      deleteIncoming: (pathname) =>
        deleteIncomingBlob(pathname, privateBlobOptions),
      reject: (message) =>
        rejectUploadSession({
          id: sessionId,
          code: "blob_contract_mismatch",
          message,
        }),
    });

    if (!queued.ok) {
      if (queued.status === 409) {
        return json(
          {
            ok: false,
            code: "upload_not_visible",
            message: "فایل هنوز در فضای قرنطینه کامل نشده است.",
          },
          { status: 409, headers: { "Retry-After": "3" } },
        );
      }
      return json(
        { ok: false, code: "queue_failed", message: queued.message },
        { status: queued.status },
      );
    }
    if (queued.completed) {
      return json(queued.result ?? { ok: true, status: "completed" });
    }
    return json(
      {
        ok: true,
        sessionId,
        status: "queued",
        message: "فایل دریافت شد و در صف پردازش قرار گرفت.",
        statusUrl: `/api/upload/status/${encodeURIComponent(sessionId)}`,
      },
      {
        status: 202,
        headers: { "Retry-After": "2" },
      },
    );
  } catch (error) {
    console.error("Secure media finalize failed", error);
    return json(
      {
        ok: false,
        code: "finalize_failed",
        message: "پردازش نهایی فایل کامل نشد؛ فایل در قرنطینه باقی ماند.",
        retryable: true,
      },
      { status: 500 },
    );
  } finally {
    await releaseUploadFinalizeLock(sessionId, lock);
  }
}
