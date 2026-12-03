import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { del, issueSignedToken } from "@vercel/blob";
import {
  handleUploadPresigned,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import {
  requirePrivateBlobCommandOptions,
  requirePrivateBlobWebhookPublicKey,
} from "@/lib/media/blob-config";
import {
  expectedIncomingPathname,
  parseSecureClientUploadPayload,
} from "@/lib/media/upload-request";
import {
  acquireUploadFinalizeLock,
  createOrGetUploadSession,
  markUploadSessionUploading,
  markUploadSessionUploaded,
  releaseUploadFinalizeLock,
} from "@/lib/media/upload-session";
import { reconcileExpiredUploadsForUser, UPLOAD_TOKEN_TTL_MS } from "@/lib/media/open-uploads";
import { assertMediaUploadAllowed } from "@/lib/media/capabilities";
import {
  authorizeUploadToken,
  handleVerifiedUploadCallback,
} from "@/lib/media/upload-flow";
import { getClientIp, consumeRateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
const MAX_BODY_BYTES = 65536;

class UploadAuthorizationError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, {
    ...init,
    headers: {
      "Cache-Control": "no-store",
      ...init?.headers,
    },
  });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const forwardedHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!forwardedHost) return false;
  try {
    return new URL(origin).host === forwardedHost;
  } catch {
    return false;
  }
}

async function tokenRateLimit(request: Request, userId: string) {
  const ip = getClientIp(request);
  const device = request.headers.get("x-upload-device-id")?.trim().slice(0, 128);
  const [userLimit, ipLimit, deviceLimit] = await Promise.all([
    consumeRateLimit({
      namespace: "media-token-user",
      identifier: userId,
      limit: 20,
      windowSeconds: 60 * 60,
    }),
    consumeRateLimit({
      namespace: "media-token-ip",
      identifier: ip,
      limit: 60,
      windowSeconds: 60 * 60,
    }),
    device
      ? consumeRateLimit({
          namespace: "media-token-device",
          identifier: device,
          limit: 30,
          windowSeconds: 60 * 60,
        })
      : Promise.resolve({ allowed: true, remaining: 1, retryAfter: 0 }),
  ]);
  const denied = [userLimit, ipLimit, deviceLimit].find((item) => !item.allowed);
  return denied
    ? { ok: false as const, retryAfter: denied.retryAfter }
    : { ok: true as const };
}

export async function POST(request: Request) {
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as unknown as HandleUploadPresignedBody;

  let privateBlobOptions: ReturnType<typeof requirePrivateBlobCommandOptions>;
  let webhookPublicKey: string;
  try {
    privateBlobOptions = requirePrivateBlobCommandOptions();
    webhookPublicKey = requirePrivateBlobWebhookPublicKey();
  } catch (error) {
    console.error("Private Blob OIDC is not configured", error);
    return json(
      { error: "فضای قرنطینه خصوصی برای آپلود تنظیم نشده است." },
      { status: 503 },
    );
  }

  if (body.type === "blob.generate-presigned-url") {
    if (!sameOrigin(request)) {
      return json({ error: "Origin درخواست معتبر نیست." }, { status: 403 });
    }
    const userId = await getSessionUserId();
    if (!userId) {
      return json({ error: "برای آپلود ابتدا وارد شو." }, { status: 401 });
    }
    const limited = await tokenRateLimit(request, userId);
    if (!limited.ok) {
      return json(
        {
          error: "تعداد درخواست‌های آپلود زیاد است. کمی بعد دوباره تلاش کن.",
          retryAfter: limited.retryAfter,
        },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfter) },
        },
      );
    }
  }

  try {
    const result = await handleUploadPresigned({
      request,
      body,
      webhookPublicKey,
      getSignedToken: async (pathname, clientPayload) => {
        const userId = await getSessionUserId();
        if (!userId) throw new Error("AUTH_REQUIRED");
        const parsed = parseSecureClientUploadPayload(clientPayload);
        if (!parsed.ok) throw new Error(`UPLOAD_REJECTED:${parsed.message}`);
        const expectedPathname = expectedIncomingPathname(parsed.data);
        if (pathname !== expectedPathname) {
          throw new Error("UPLOAD_REJECTED:مسیر فایل ورودی معتبر نیست.");
        }
        const capability = await assertMediaUploadAllowed({
          kind: parsed.data.metadata.kind,
          bytes: parsed.data.expectedBytes,
        });
        if (!capability.ok) {
          throw new Error(`UPLOAD_REJECTED:${capability.message}`);
        }

        await reconcileExpiredUploadsForUser(userId);
        const { sessionId, mimeType, expectedBytes, originalName, metadata } = parsed.data;
        const lock = await acquireUploadFinalizeLock(sessionId);
        if (!lock) {
          throw new UploadAuthorizationError("این آپلود در حال پردازش است. کمی بعد دوباره تلاش کن.", 409);
        }
        try {
          const validUntil = Date.now() + UPLOAD_TOKEN_TTL_MS;
          const authorized = await authorizeUploadToken({
            createSession: () => createOrGetUploadSession({
              id: sessionId,
              userId,
              ipAddress: getClientIp(request),
              pathname,
              originalName,
              mimeType,
              expectedBytes,
              metadata,
            }),
            issueToken: () => issueSignedToken({
              ...privateBlobOptions,
              pathname,
              operations: ["put"],
              allowedContentTypes: [mimeType],
              maximumSizeInBytes: expectedBytes,
              validUntil,
            }),
            markUploading: async (id) => {
              if (!await markUploadSessionUploading(id)) {
                throw new UploadAuthorizationError("آپلود قبلاً به مرحله بعد رسیده است.", 409);
              }
            },
          });
          if (!authorized.ok) {
            throw new UploadAuthorizationError(authorized.message, authorized.status, authorized.code);
          }
          return {
            token: authorized.token,
            urlOptions: {
              allowedContentTypes: [mimeType],
              maximumSizeInBytes: expectedBytes,
              validUntil,
              addRandomSuffix: false,
              allowOverwrite: false,
              cacheControlMaxAge: 60,
              tokenPayload: JSON.stringify({ sessionId }),
            },
          };
        } finally {
          await releaseUploadFinalizeLock(sessionId, lock);
        }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        let sessionId = "";
        try {
          const parsed = JSON.parse(tokenPayload || "{}") as {
            sessionId?: unknown;
          };
          sessionId = typeof parsed.sessionId === "string" ? parsed.sessionId : "";
        } catch {}
        if (!sessionId) {
          await del(blob.pathname, { ...privateBlobOptions }).catch(() => undefined);
          return;
        }
        await handleVerifiedUploadCallback({
          sessionId,
          blob: {
            pathname: blob.pathname,
            url: blob.url,
            contentType: blob.contentType,
          },
          markUploaded: markUploadSessionUploaded,
          deleteIncoming: (target) =>
            del(target, { ...privateBlobOptions }).catch(() => undefined),
        });
      },
    });
    return json(result);
  } catch (error) {
    if (error instanceof UploadAuthorizationError) {
      return json({ code: error.code, error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : String(error);
    if (message === "AUTH_REQUIRED") {
      return json({ error: "برای آپلود ابتدا وارد شو." }, { status: 401 });
    }
    if (message.startsWith("UPLOAD_REJECTED:")) {
      return json(
        { error: message.slice("UPLOAD_REJECTED:".length) },
        { status: 400 },
      );
    }
    console.error("Secure presigned Blob route failed", error);
    return json({ error: "صدور مجوز آپلود ناموفق بود." }, { status: 500 });
  }
}
