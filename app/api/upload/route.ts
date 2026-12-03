import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { saveMediaUpload } from "@/lib/admin/media-management";
import { isProductionRuntime } from "@/lib/media/public-url";
import { privateBlobCommandOptions, publicBlobToken } from "@/lib/media/blob-config";
import { reconcileExpiredUploadsForUser } from "@/lib/media/open-uploads";
import { isPrivateMediaUsage } from "@/lib/media/upload-policy";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  commitMediaUploadQuota,
  releaseMediaUploadQuota,
  reserveMediaUploadQuota,
} from "@/lib/media/upload-quota";
import {
  assertMediaUploadAllowed,
  getMediaUploadCapabilities,
} from "@/lib/media/capabilities";
import { mediaUploadPolicyError, policyForMime } from "@/lib/media/upload-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export async function POST(req: Request) {
  // Production direct uploads require an explicit non-Vercel transport choice
  // and durable public Blob storage. Ephemeral filesystem storage is forbidden.
  const directProductionUpload =
    process.env.VERCEL !== "1" &&
    process.env.MEDIA_UPLOAD_TRANSPORT?.trim().toLowerCase() === "server" &&
    Boolean(publicBlobToken());
  if (isProductionRuntime() && !directProductionUpload) {
    return json(
      { ok: false, message: "سرویس آپلود این محیط آماده نیست." },
      { status: 503 },
    );
  }

  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "برای آپلود ابتدا وارد شو." }, { status: 401 });

  const ipAddress = getClientIp(req);
  const [userLimit, ipLimit] = await Promise.all([
    consumeRateLimit({
      namespace: "upload-user",
      identifier: userId,
      limit: 30,
      windowSeconds: 60 * 60,
    }),
    consumeRateLimit({
      namespace: "upload-ip",
      identifier: ipAddress,
      limit: 80,
      windowSeconds: 60 * 60,
    }),
  ]);
  const denied = [userLimit, ipLimit].find((item) => !item.allowed);
  if (denied) return rateLimitResponse(denied.retryAfter);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return json({ ok: false, message: "فایلی ارسال نشد." }, { status: 400 });
  if (isProductionRuntime() && isPrivateMediaUsage(form?.get("usage") ?? form?.get("usageContext"))) {
    return json({ ok: false, message: "این فایل به جریان آپلود خصوصی نیاز دارد." }, { status: 503 });
  }
  const policyError = mediaUploadPolicyError({
    mimeType: file.type,
    bytes: file.size,
    kind: form?.get("kind"),
    usage: form?.get("usage") ?? form?.get("usageContext"),
  });
  if (policyError) return json({ ok: false, message: policyError }, { status: 400 });
  const capabilities = await getMediaUploadCapabilities();
  if (!capabilities.uploads) {
    return json(
      { ok: false, message: capabilities.reason ?? "آپلود موقتاً غیرفعال است." },
      { status: 503 },
    );
  }
  const policy = policyForMime(file.type);
  if (policy) {
    const allowed = await assertMediaUploadAllowed({
      kind: policy.kind,
      bytes: file.size,
    });
    if (!allowed.ok) {
      return json(
        { ok: false, message: allowed.message },
        { status: allowed.status },
      );
    }
  }

  if (privateBlobCommandOptions()) await reconcileExpiredUploadsForUser(userId);
  const quota = await reserveMediaUploadQuota({
    userId,
    ipAddress,
    bytes: file.size,
  });
  if (!quota.ok) {
    return json({ ok: false, code: quota.code, message: quota.message }, { status: quota.status });
  }

  const payload = {
    kind: form?.get("kind"),
    usage: form?.get("usage") ?? form?.get("usageContext"),
    entityType: form?.get("entityType") ?? form?.get("ownerType"),
    entityId: form?.get("entityId") ?? form?.get("ownerId"),
    title: form?.get("title"),
    altText: form?.get("altText"),
    caption: form?.get("caption"),
    tags: form?.get("tags"),
  };

  let result: Awaited<ReturnType<typeof saveMediaUpload>>;
  try {
    result = await saveMediaUpload(file, payload, {
      userId,
      uploadedByType: "user",
      ipAddress,
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
  } catch (error) {
    await releaseMediaUploadQuota(quota.reservation);
    console.error("Media upload failed", error);
    return json({ ok: false, message: "آپلود رسانه کامل نشد." }, { status: 500 });
  }
  if (!result.ok) {
    await releaseMediaUploadQuota(quota.reservation);
    return json({ ok: false, message: result.error }, { status: result.status });
  }
  const committed = await commitMediaUploadQuota(quota.reservation, file.size);
  if (!committed) {
    return json(
      { ok: false, message: "ثبت سهمیه نهایی آپلود کامل نشد." },
      { status: 500 },
    );
  }

  return json({
    ok: true,
    message: result.message ?? "فایل آپلود شد.",
    url: result.data.url,
    name: result.data.originalName ?? result.data.title,
    size: result.data.size,
    kind: result.data.assetType ?? result.data.kind,
    media: result.data,
  }, { status: result.status ?? 200 });
}
