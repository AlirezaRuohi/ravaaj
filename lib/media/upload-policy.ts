export type SecureMediaKind = "image" | "video";

export type SecureMediaUsage =
  | "cover"
  | "gallery"
  | "icon"
  | "video"
  | "evidence"
  | "avatar"
  | "public_avatar"
  | "badge"
  | "document"
  | "other";

export type UploadPolicy = {
  kind: SecureMediaKind;
  mimeType: string;
  extension: "jpg" | "png" | "webp" | "mp4" | "webm";
  maximumSizeInBytes: number;
};

export const IMAGE_UPLOAD_MAX_BYTES = 6 * 1024 * 1024;
export const PUBLIC_PROFILE_AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const VIDEO_UPLOAD_MAX_BYTES = 80 * 1024 * 1024;
export const INCOMING_BLOB_PREFIX = "uploads/media/incoming/";

const POLICIES: Record<string, UploadPolicy> = {
  "image/jpeg": {
    kind: "image",
    mimeType: "image/jpeg",
    extension: "jpg",
    maximumSizeInBytes: IMAGE_UPLOAD_MAX_BYTES,
  },
  "image/png": {
    kind: "image",
    mimeType: "image/png",
    extension: "png",
    maximumSizeInBytes: IMAGE_UPLOAD_MAX_BYTES,
  },
  "image/webp": {
    kind: "image",
    mimeType: "image/webp",
    extension: "webp",
    maximumSizeInBytes: IMAGE_UPLOAD_MAX_BYTES,
  },
  "video/mp4": {
    kind: "video",
    mimeType: "video/mp4",
    extension: "mp4",
    maximumSizeInBytes: VIDEO_UPLOAD_MAX_BYTES,
  },
  "video/webm": {
    kind: "video",
    mimeType: "video/webm",
    extension: "webm",
    maximumSizeInBytes: VIDEO_UPLOAD_MAX_BYTES,
  },
};

function clean(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function enabledByEnvironment(name: string, fallback: boolean) {
  const value = clean(process.env[name]);
  if (!value) return fallback;
  return ["true", "1", "on", "yes"].includes(value);
}

export function policyForMime(mimeType: unknown): UploadPolicy | null {
  return POLICIES[clean(mimeType)] ?? null;
}

export function normalizeSecureUsage(
  value: unknown,
  kind: SecureMediaKind,
): SecureMediaUsage {
  const usage = clean(value);
  const aliases: Record<string, SecureMediaUsage> = {
    "product-cover": "cover",
    "product-gallery": "gallery",
    "product-icon": "icon",
    "product-video": "video",
    "product-badge": "badge",
    "product-document": "document",
  };
  const normalized = aliases[usage] ?? usage;
  if (
    normalized === "cover" ||
    normalized === "gallery" ||
    normalized === "icon" ||
    normalized === "video" ||
    normalized === "evidence" ||
    normalized === "avatar" ||
    normalized === "public_avatar" ||
    normalized === "badge" ||
    normalized === "document" ||
    normalized === "other"
  ) {
    return normalized;
  }
  return kind === "video" ? "video" : "gallery";
}

export function isPrivateMediaUsage(usage: unknown) {
  return clean(usage) === "evidence";
}

export function incomingPathnameFor(
  sessionId: string,
  policy: UploadPolicy,
) {
  return `${INCOMING_BLOB_PREFIX}${sessionId}.${policy.extension}`;
}

export function isValidUploadSessionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function mediaUploadPolicyError(input: {
  mimeType: unknown;
  bytes: unknown;
  kind?: unknown;
  usage?: unknown;
  production?: boolean;
  // Browser callers use the authenticated server's capabilities response;
  // server-only environment variables are not present in client bundles.
  videoEnabled?: boolean;
}) {
  const mimeType = clean(input.mimeType);
  if (!enabledByEnvironment("MEDIA_UPLOADS_ENABLED", true)) {
    return "آپلود رسانه موقتاً غیرفعال است.";
  }
  if (mimeType === "image/gif") {
    return "GIF متحرک فعلاً مجاز نیست؛ برای محتوای متحرک MP4 یا WebM بفرست.";
  }
  if (mimeType === "application/pdf" || clean(input.kind) === "document") {
    return "آپلود PDF تا زمان اتصال اسکن ضدبدافزار/CDR غیرفعال است.";
  }

  const policy = policyForMime(mimeType);
  if (!policy) {
    return "فرمت مجاز نیست. تصویر JPG/PNG/WEBP یا ویدیوی MP4/WEBM بفرست.";
  }

  if (clean(input.usage) === "public_avatar" && !["image/png", "image/webp"].includes(mimeType)) {
    return "برای تصویر هویت عمومی فقط PNG یا WebP مجاز است.";
  }

  const bytes = Number(input.bytes);
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return "فایل خالی یا نامعتبر است.";
  if (clean(input.usage) === "public_avatar" && bytes > PUBLIC_PROFILE_AVATAR_MAX_BYTES) {
    return "حجم تصویر هویت عمومی نباید بیشتر از ۲ مگابایت باشد.";
  }
  if (bytes > policy.maximumSizeInBytes) {
    const maxMb = Math.floor(policy.maximumSizeInBytes / 1024 / 1024);
    return `حجم فایل زیاد است؛ حداکثر ${maxMb.toLocaleString("fa-IR")} مگابایت مجاز است.`;
  }

  if (
    policy.kind === "image" &&
    !enabledByEnvironment("MEDIA_IMAGE_UPLOADS_ENABLED", true)
  ) {
    return "آپلود تصویر موقتاً غیرفعال است.";
  }
  if (
    policy.kind === "video" &&
    input.production &&
    !(input.videoEnabled ?? videoProcessingEnabled())
  ) {
    return "آپلود ویدیو موقتاً غیرفعال است.";
  }

  return null;
}

export function videoProcessingEnabled() {
  const uploads = enabledByEnvironment("MEDIA_UPLOADS_ENABLED", true);
  const vercelNative = process.env.VERCEL === "1";
  const video = enabledByEnvironment(
    "MEDIA_VIDEO_UPLOADS_ENABLED",
    vercelNative || process.env.NODE_ENV !== "production",
  );
  return uploads && video;
}
