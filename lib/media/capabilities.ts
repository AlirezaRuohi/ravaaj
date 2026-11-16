import { prisma } from "@/lib/db/prisma";
import { publicBlobToken } from "@/lib/media/blob-config";
import {
  IMAGE_UPLOAD_MAX_BYTES,
  VIDEO_UPLOAD_MAX_BYTES,
} from "@/lib/media/upload-policy";

export type MediaUploadCapabilities = {
  uploads: boolean;
  images: boolean;
  videos: boolean;
  pdf: boolean;
  gif: boolean;
  maxImageBytes: number;
  maxVideoBytes: number;
  transport?: "presigned" | "server";
  reason?: string;
};

const CACHE_MS = 15_000;
let cached:
  | { expiresAt: number; value: MediaUploadCapabilities }
  | undefined;

function envBoolean(name: string, fallback: boolean) {
  const value = process.env[name]?.trim().toLowerCase();
  if (!value) return fallback;
  return ["true", "1", "on", "yes"].includes(value);
}

function positiveInt(value: unknown, fallback: number, maximum: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0
    ? Math.min(maximum, parsed)
    : fallback;
}

export function environmentUploadSwitches() {
  const uploads = envBoolean("MEDIA_UPLOADS_ENABLED", true);
  const images = uploads && envBoolean("MEDIA_IMAGE_UPLOADS_ENABLED", true);
  const vercelNativeVideo = process.env.VERCEL === "1";
  const videoFlag =
    uploads &&
    envBoolean(
      "MEDIA_VIDEO_UPLOADS_ENABLED",
      vercelNativeVideo || process.env.NODE_ENV !== "production",
    );
  // Kept for compatibility with operational/admin diagnostics. Vercel-native
  // finalization no longer requires an external always-on worker.
  const workerReady =
    vercelNativeVideo || envBoolean("MEDIA_VIDEO_WORKER_ENABLED", false);
  return {
    uploads,
    images,
    videos: videoFlag,
    pdf: false,
    gif: false,
    videoFlag,
    workerReady,
    vercelNativeVideo,
  };
}

export async function getMediaUploadCapabilities(options: {
  fresh?: boolean;
} = {}): Promise<MediaUploadCapabilities> {
  if (!options.fresh && cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const env = environmentUploadSwitches();
  const config = await prisma.mediaRuntimeConfig
    .findUnique({ where: { key: "uploads" } })
    .catch(() => null);

  // Direct server uploads are an explicit opt-in for non-Vercel hosts.
  // Only enable them when a durable PUBLIC Blob token is available; never
  // fall back silently to ephemeral container storage.
  const requestedServerTransport =
    process.env.VERCEL !== "1" &&
    process.env.MEDIA_UPLOAD_TRANSPORT?.trim().toLowerCase() === "server";
  const serverStorageReady = !requestedServerTransport || Boolean(publicBlobToken());
  const uploads = env.uploads && serverStorageReady && (config?.uploadsEnabled ?? true);
  const images = uploads && env.images && (config?.imagesEnabled ?? true);
  // An explicit deployment flag must be able to enable video even when an
  // older database row still carries the historical videosEnabled=false
  // default. An explicit false remains fail-closed through env.videos.
  const hasExplicitVideoFlag = Boolean(process.env.MEDIA_VIDEO_UPLOADS_ENABLED?.trim());
  const videos =
    uploads &&
    env.videos &&
    (hasExplicitVideoFlag ? true : (config?.videosEnabled ?? true));
  const value: MediaUploadCapabilities = {
    uploads,
    images,
    videos,
    // PDF and GIF stay fail-closed until their dedicated AV/CDR or conversion
    // pipelines are implemented. A database toggle alone can never enable them.
    pdf: false,
    gif: false,
    maxImageBytes: positiveInt(
      config?.maxImageBytes,
      IMAGE_UPLOAD_MAX_BYTES,
      IMAGE_UPLOAD_MAX_BYTES,
    ),
    maxVideoBytes: positiveInt(
      config?.maxVideoBytes,
      VIDEO_UPLOAD_MAX_BYTES,
      VIDEO_UPLOAD_MAX_BYTES,
    ),
    transport: requestedServerTransport ? "server" : "presigned",
    ...(!serverStorageReady
      ? { reason: "فضای ذخیره‌سازی آپلود روی سرور آماده نیست." }
      : !uploads
        ? { reason: "آپلود رسانه موقتاً توسط مدیریت غیرفعال شده است." }
        : {}),
  };
  cached = { value, expiresAt: Date.now() + CACHE_MS };
  return value;
}

export function clearMediaCapabilitiesCache() {
  cached = undefined;
}

export async function assertMediaUploadAllowed(input: {
  kind: "image" | "video";
  bytes: number;
}) {
  const capabilities = await getMediaUploadCapabilities();
  if (!capabilities.uploads) {
    return { ok: false as const, status: 503, message: capabilities.reason ?? "آپلود غیرفعال است." };
  }
  if (input.kind === "image" && !capabilities.images) {
    return { ok: false as const, status: 503, message: "آپلود تصویر موقتاً غیرفعال است." };
  }
  if (input.kind === "video" && !capabilities.videos) {
    return {
      ok: false as const,
      status: 503,
      message: "آپلود ویدیو موقتاً غیرفعال است.",
    };
  }
  const maximum =
    input.kind === "video"
      ? capabilities.maxVideoBytes
      : capabilities.maxImageBytes;
  if (input.bytes > maximum) {
    return {
      ok: false as const,
      status: 400,
      message: `حجم فایل بیشتر از سقف فعلی ${Math.floor(maximum / 1024 / 1024).toLocaleString("fa-IR")} مگابایت است.`,
    };
  }
  return { ok: true as const, capabilities };
}
