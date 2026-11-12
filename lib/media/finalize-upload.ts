import { createWriteStream } from "fs";
import { mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import { del, get } from "@vercel/blob";
import { NextResponse } from "next/server";
import {
  savePreparedMediaUpload,
  saveProcessedMediaPath,
  type ProcessedMediaPath,
} from "@/lib/admin/media-management";
import {
  type BlobAuthOptions,
  requirePrivateBlobCommandOptions,
} from "@/lib/media/blob-config";
import { prepareMediaUpload } from "@/lib/media/prepare-media-upload";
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
import { verifyVideoContainerFile } from "@/lib/media/video-container";
import { consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";
import {
  deleteSupabaseStorageObject,
  getSupabaseStorageObject,
  mediaStorageProvider,
  supabaseStorageObjectUrl,
} from "@/lib/media/supabase-storage";


function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...init?.headers },
  });
}

async function deleteIncomingBlob(pathname: string, auth: BlobAuthOptions | null) {
  if (mediaStorageProvider() === "supabase-storage") {
    await deleteSupabaseStorageObject("private", pathname);
    return;
  }
  if (!auth) throw new Error("Private Blob credentials are missing.");
  try {
    await del(pathname, { ...auth });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/404|not found/i.test(message)) throw error;
  }
}

async function tryDeleteIncomingBlob(pathname: string, auth: BlobAuthOptions | null) {
  try {
    await deleteIncomingBlob(pathname, auth);
    return true;
  } catch (error) {
    console.warn("Incoming Blob deletion failed; leaving session recoverable", error);
    return false;
  }
}

async function rejectMediaAndDelete(input: {
  session: SecureUploadSession;
  privateBlobOptions: BlobAuthOptions | null;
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
          "فایل نامعتبر تشخیص داده شد اما حذف قرنطینه کامل نشد؛ فایل برای بررسی مجدد نگه داشته شد.",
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

async function getVerifiedIncomingBlob(
  session: SecureUploadSession,
  privateBlobOptions: BlobAuthOptions | null,
) {
  if (mediaStorageProvider() === "supabase-storage") {
    const response = await getSupabaseStorageObject("private", session.pathname);
    if (!response) return null;
    const actualType = (response.headers.get("content-type") ?? "")
      .split(";", 1)[0]
      ?.trim()
      .toLowerCase() || "";
    const size = Number(response.headers.get("content-length"));
    const exactMatch =
      Boolean(response.body) &&
      Number.isSafeInteger(size) &&
      size === session.expectedBytes &&
      actualType === session.mimeType;
    if (!exactMatch) {
      await response.body?.cancel().catch(() => undefined);
      return false;
    }
    return {
      blob: {
        pathname: session.pathname,
        url: supabaseStorageObjectUrl("private", session.pathname),
        contentType: actualType,
        size,
      },
      stream: response.body,
    };
  }

  if (!privateBlobOptions) throw new Error("Private Blob credentials are missing.");
  const blobResult = await get(session.pathname, {
    access: "private",
    ...privateBlobOptions,
    useCache: false,
    abortSignal: AbortSignal.timeout(60_000),
  });
  if (!blobResult || blobResult.statusCode !== 200) return null;

  const actualType = blobResult.blob.contentType
    .split(";", 1)[0]
    ?.trim()
    .toLowerCase();
  const exactMatch =
    blobResult.blob.pathname === session.pathname &&
    blobResult.blob.size === session.expectedBytes &&
    actualType === session.mimeType;
  return exactMatch ? blobResult : false;
}

async function finalizeImageInline(input: {
  request: Request;
  userId: string;
  session: SecureUploadSession;
  privateBlobOptions: BlobAuthOptions | null;
}) {
  const { request, userId, session, privateBlobOptions } = input;
  const incoming = await getVerifiedIncomingBlob(session, privateBlobOptions);
  if (incoming === null) {
    return json(
      {
        ok: false,
        code: "upload_not_visible",
        message: "فایل هنوز در فضای قرنطینه کامل نشده است.",
      },
      { status: 409, headers: { "Retry-After": "3" } },
    );
  }
  if (incoming === false) {
    return rejectMediaAndDelete({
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
    url: incoming.blob.url,
    contentType: incoming.blob.contentType,
  });

  const sourceBuffer = Buffer.from(await new Response(incoming.stream).arrayBuffer());
  if (sourceBuffer.length !== session.expectedBytes) {
    return rejectMediaAndDelete({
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
    return rejectMediaAndDelete({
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
    actualBytes: incoming.blob.size,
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

async function finalizeVideoInline(input: {
  request: Request;
  userId: string;
  session: SecureUploadSession;
  privateBlobOptions: BlobAuthOptions | null;
}) {
  const { request, userId, session, privateBlobOptions } = input;
  const incoming = await getVerifiedIncomingBlob(session, privateBlobOptions);
  if (incoming === null) {
    return json(
      {
        ok: false,
        code: "upload_not_visible",
        message: "ویدیو هنوز در فضای قرنطینه کامل نشده است.",
      },
      { status: 409, headers: { "Retry-After": "3" } },
    );
  }
  if (incoming === false) {
    return rejectMediaAndDelete({
      session,
      privateBlobOptions,
      code: "blob_contract_mismatch",
      message:
        "اندازه، مسیر یا نوع واقعی ویدیو با رزرو اولیه سازگار نیست؛ فایل حذف شد.",
      status: 400,
    });
  }

  await markUploadSessionUploaded({
    id: session.id,
    pathname: session.pathname,
    url: incoming.blob.url,
    contentType: incoming.blob.contentType,
  });

  const dir = await mkdtemp(path.join(tmpdir(), "rawag-video-finalize-"));
  const sourcePath = path.join(dir, session.mimeType === "video/webm" ? "source.webm" : "source.mp4");
  try {
    await pipeline(
      Readable.fromWeb(incoming.stream as never),
      createWriteStream(sourcePath, { flags: "wx" }),
    );

    let verified;
    try {
      verified = await verifyVideoContainerFile({
        filePath: sourcePath,
        mimeType: session.mimeType,
        expectedBytes: session.expectedBytes,
      });
    } catch (error) {
      console.warn(
        "Vercel-native video verification rejected upload",
        error instanceof Error ? error.message : error,
      );
      return rejectMediaAndDelete({
        session,
        privateBlobOptions,
        code: "unsafe_video_container",
        message:
          "ساختار واقعی ویدیو با فرمت مجاز MP4/WebM سازگار نیست؛ فایل ذخیره نشد.",
        status: 400,
      });
    }

    const processed = {
      filePath: sourcePath,
      size: verified.size,
      sha256: verified.sha256,
      kind: "video",
      mimeType: session.mimeType,
      outputName: session.originalName,
      sourceOriginalName: session.originalName,
      sourceMimeType: session.mimeType,
      sourceSize: verified.size,
      scanStatus: "container_structure_verified_vercel",
      metadata: {
        format: verified.format,
        container: verified.container,
        ...(verified.majorBrand ? { majorBrand: verified.majorBrand } : {}),
      },
    } satisfies ProcessedMediaPath;

    const saved = await saveProcessedMediaPath(
      processed,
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
          code: "video_save_failed",
          message: saved.error,
          retryable: saved.status >= 500,
        },
        { status: saved.status },
      );
    }

    const responseBody = {
      ok: true,
      message: saved.message ?? "ویدیو بررسی و ذخیره شد.",
      url: saved.data.url,
      name: saved.data.originalName ?? saved.data.title,
      size: saved.data.size,
      kind: saved.data.assetType ?? saved.data.kind,
      media: saved.data,
    };
    const completed = await completeUploadSession({
      id: session.id,
      actualBytes: verified.size,
      result: responseBody,
    });
    if (!completed) {
      return json(
        {
          ok: false,
          code: "session_complete_failed",
          message: "ویدیو ذخیره شد اما ثبت نهایی جلسه کامل نشد؛ دوباره تلاش کن.",
          retryable: true,
        },
        { status: 500 },
      );
    }

    await deleteIncomingBlob(session.pathname, privateBlobOptions).catch((error) => {
      console.warn("Incoming video cleanup deferred to sweep", error);
    });
    return json(responseBody, { status: saved.status ?? 200 });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export async function finalizeManagedUpload(
  request: Request,
  userId: string,
  sessionId: string,
) {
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

    const privateBlobOptions =
      mediaStorageProvider() === "supabase-storage"
        ? null
        : requirePrivateBlobCommandOptions();
    if (session.metadata.kind === "image") {
      return await finalizeImageInline({
        request,
        userId,
        session,
        privateBlobOptions,
      });
    }
    if (session.metadata.kind === "video") {
      return await finalizeVideoInline({
        request,
        userId,
        session,
        privateBlobOptions,
      });
    }

    return rejectMediaAndDelete({
      session,
      privateBlobOptions,
      code: "unsupported_media_kind",
      message: "نوع فایل توسط مسیر امن ثبت رسانه پشتیبانی نمی‌شود.",
      status: 400,
    });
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

