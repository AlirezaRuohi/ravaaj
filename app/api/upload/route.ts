import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { saveMediaUpload } from "@/lib/admin/media-management";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  releaseMediaUploadQuota,
  reserveMediaUploadQuota,
} from "@/lib/media/upload-quota";

export const dynamic = "force-dynamic";

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export async function POST(req: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "برای آپلود ابتدا وارد شو." }, { status: 401 });

  const limit = await consumeRateLimit({
    namespace: "upload-user",
    identifier: userId,
    limit: 30,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return json({ ok: false, message: "فایلی ارسال نشد." }, { status: 400 });

  const quota = await reserveMediaUploadQuota({
    userId,
    ipAddress: getClientIp(req),
    bytes: file.size,
  });
  if (!quota.ok) {
    return json({ ok: false, message: quota.message }, { status: quota.status });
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
      ipAddress: getClientIp(req),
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
