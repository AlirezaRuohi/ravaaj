import crypto from "crypto";
import { createReadStream } from "fs";
import { copyFile, mkdir, readFile, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { del, head, put } from "@vercel/blob";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { isProductionRuntime } from "@/lib/media/public-url";
import {
  privateBlobCommandOptions,
  publicBlobCommandOptions,
  requirePrivateBlobCommandOptions,
  requirePublicBlobCommandOptions,
} from "@/lib/media/blob-config";
import { prepareMediaUpload, type PreparedMediaUpload } from "@/lib/media/prepare-media-upload";
import { isPrivateMediaUsage } from "@/lib/media/upload-policy";
import { decideUserMediaOwnerAccess } from "@/lib/media/ownership-policy";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { getPlanLimits } from "@/lib/revenue/plus-contract";
import {
  deleteSupabaseStorageObject,
  headSupabaseStorageObject,
  mediaStorageProvider,
  supabaseStoragePathFromPublicUrl,
  uploadSupabaseStorageObject,
} from "@/lib/media/supabase-storage";
import {
  assertWorkspaceStorageCapacityInTransaction,
  getEffectiveWorkspaceLimitsInTransaction,
  isQuotaIncreaseBlocked,
  WorkspaceQuotaExceededError,
} from "@/lib/revenue/quotas";
import {
  detachMediaReferences,
  findMediaReferences,
} from "@/lib/media/references";

export type MediaKind = "image" | "video" | "document";
export type MediaUsage =
  | "cover"
  | "gallery"
  | "icon"
  | "video"
  | "document"
  | "evidence"
  | "avatar"
  | "public_avatar"
  | "badge"
  | "other";
export type MediaOwnerType =
  | "product"
  | "need"
  | "idea"
  | "campaign"
  | "user"
  | "creator"
  | "admin"
  | "none";

export type MediaUploadContext = {
  actorEmail?: string;
  actorAdminId?: string;
  userId?: string;
  uploadedByType?: "admin" | "user";
  ipAddress?: string;
  userAgent?: string;
  uploadSessionId?: string;
};

export type ProcessedMediaPath = {
  filePath: string;
  size: number;
  sha256: string;
  kind: "image" | "video";
  mimeType: string;
  outputName: string;
  sourceOriginalName: string;
  sourceMimeType: string;
  sourceSize: number;
  scanStatus: string;
  metadata: Record<string, string | number | null>;
  poster?: {
    filePath: string;
    mimeType: string;
    extension: string;
    size: number;
  };
  thumbnail?: {
    filePath: string;
    mimeType: string;
    extension: string;
    size: number;
  };
};

type MediaResult<T> =
  | { ok: true; status?: number; message?: string; data: T }
  | { ok: false; status: number; error: string };

function mediaInternalFailure(
  operation: string,
  error: unknown,
  publicMessage: string,
): MediaResult<never> {
  console.error(`[media:${operation}] failed`, {
    message: error instanceof Error ? error.message : String(error),
  });
  return { ok: false, status: 500, error: publicMessage };
}

type JsonRecord = Record<string, unknown>;

const MEDIA_ENTITY = "mediaAssets";
const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads", "media");
const PRIVATE_UPLOAD_ROOT = path.join(process.cwd(), ".data", "media-private");
const PUBLIC_ROOT = "/uploads/media";
const BLOB_PUBLIC_BASE_PATH = "uploads/media";
const BLOB_PRIVATE_BASE_PATH = "uploads/media/private";

type StorageProvider = "local" | "vercel-blob" | "supabase-storage";

type StoredMedia = {
  provider: StorageProvider;
  access: "public" | "private";
  url: string;
  pathname: string;
  downloadUrl?: string;
  contentType?: string;
};

type UserOwnerAuthorization =
  | { ok: true; canAttach: boolean; canonicalOwnerId?: string; workspaceId?: string | null }
  | { ok: false; status: number; error: string };

function positiveByteLimit(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

async function hasPublicStorageCapacity(input: {
  additionalBytes: number;
  replacingMediaId?: string;
}) {
  const envLimit = positiveByteLimit(
    process.env.MEDIA_PUBLIC_STORAGE_MAX_BYTES,
    100 * 1024 * 1024 * 1024,
  );
  const [config, usage] = await Promise.all([
    prisma.mediaRuntimeConfig.findUnique({
      where: { key: "uploads" },
      select: { publicStorageMaxBytes: true },
    }),
    prisma.mediaAsset.aggregate({
      where: {
        storageAccess: "public",
        deletedAt: null,
        ...(input.replacingMediaId
          ? { id: { not: input.replacingMediaId } }
          : {}),
      },
      _sum: { size: true },
    }),
  ]);
  const configuredLimit = Number(
    config?.publicStorageMaxBytes ?? BigInt(envLimit),
  );
  const limit = Math.min(envLimit, configuredLimit);
  return (usage._sum.size ?? 0) + input.additionalBytes <= limit;
}

async function authorizeUserMediaOwner(
  ownerType: MediaOwnerType,
  ownerId: string,
  userId?: string,
): Promise<UserOwnerAuthorization> {
  if (
    ownerType === "none" ||
    ownerType === "user" ||
    ownerType === "admin" ||
    !userId ||
    !ownerId
  ) {
    return decideUserMediaOwnerAccess({
      ownerType,
      requestedOwnerId: ownerId,
      userId,
    });
  }

  if (ownerType === "creator") {
    const creator = await prisma.creator.findFirst({
      where: { OR: [{ id: ownerId }, { userId: ownerId }] },
      select: { id: true, userId: true, workspaceId: true },
    });
    const canManageOwner = creator
      ? await userCanManageOwnedEntity({
          userId,
          ownerWorkspaceId: creator.workspaceId,
          legacyOwnerUserId: creator.userId,
        })
      : false;
    const decision = decideUserMediaOwnerAccess({
      ownerType,
      requestedOwnerId: ownerId,
      userId,
      found: Boolean(creator),
      canonicalOwnerId: creator?.id,
      ownerUserId: creator?.userId,
      canManageOwner,
    });
    return decision.ok ? { ...decision, workspaceId: creator?.workspaceId ?? null } : decision;
  }

  if (ownerType === "product") {
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { id: true, creatorId: true, ownerWorkspaceId: true, status: true },
    });
    const canManageOwner = product
      ? await userCanManageOwnedEntity({
          userId,
          ownerWorkspaceId: product.ownerWorkspaceId,
          legacyOwnerUserId: product.creatorId,
        })
      : false;
    const decision = decideUserMediaOwnerAccess({
      ownerType,
      requestedOwnerId: ownerId,
      userId,
      found: Boolean(product),
      canonicalOwnerId: product?.id,
      ownerUserId: product?.creatorId,
      status: product?.status,
      canManageOwner,
    });
    return decision.ok ? { ...decision, workspaceId: product?.ownerWorkspaceId ?? null } : decision;
  }

  if (ownerType === "need" || ownerType === "idea") {
    const need = await prisma.need.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { id: true, authorUserId: true, ownerWorkspaceId: true, status: true },
    });
    const canManageOwner = need
      ? await userCanManageOwnedEntity({
          userId,
          ownerWorkspaceId: need.ownerWorkspaceId,
          legacyOwnerUserId: need.authorUserId,
        })
      : false;
    const decision = decideUserMediaOwnerAccess({
      ownerType,
      requestedOwnerId: ownerId,
      userId,
      found: Boolean(need),
      canonicalOwnerId: need?.id,
      ownerUserId: need?.authorUserId,
      status: need?.status,
      canManageOwner,
    });
    return decision.ok ? { ...decision, workspaceId: need?.ownerWorkspaceId ?? null } : decision;
  }

  const campaign = await prisma.campaign.findFirst({
    where: { OR: [{ id: ownerId }, { slug: ownerId }] },
    select: { id: true, creatorId: true, ownerWorkspaceId: true, status: true },
  });
  const canManageOwner = campaign
    ? await userCanManageOwnedEntity({
        userId,
        ownerWorkspaceId: campaign.ownerWorkspaceId,
        legacyOwnerUserId: campaign.creatorId,
      })
    : false;
  const decision = decideUserMediaOwnerAccess({
    ownerType,
    requestedOwnerId: ownerId,
    userId,
    found: Boolean(campaign),
    canonicalOwnerId: campaign?.id,
    ownerUserId: campaign?.creatorId,
    status: campaign?.status,
    canManageOwner,
  });
  return decision.ok ? { ...decision, workspaceId: campaign?.ownerWorkspaceId ?? null } : decision;
}

const DANGEROUS_EXTENSIONS = new Set([
  "svg",
  "html",
  "htm",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "jsx",
  "php",
  "asp",
  "aspx",
  "jsp",
  "exe",
  "dll",
  "bat",
  "cmd",
  "sh",
  "ps1",
  "jar",
]);

function cleanStr(value: unknown): string {
  return typeof value === "string"
    ? value.trim()
    : value == null
      ? ""
      : String(value).trim();
}

function fa(date: Date) {
  return date.toLocaleString("fa-IR");
}

function normalizeKind(value: unknown): MediaKind {
  const kind = cleanStr(value).toLowerCase();
  return kind === "video" || kind === "document" ? kind : "image";
}

function normalizeUsage(value: unknown, kind: MediaKind): MediaUsage {
  const usage = cleanStr(value).toLowerCase();
  const aliases: Record<string, MediaUsage> = {
    "product-cover": "cover",
    "product-gallery": "gallery",
    "product-icon": "icon",
    "product-video": "video",
    "product-document": "document",
    "product-badge": "badge",
  };
  const normalized = aliases[usage] ?? usage;
  if (
    [
      "cover",
      "gallery",
      "icon",
      "video",
      "document",
      "evidence",
      "avatar",
      "public_avatar",
      "badge",
      "other",
    ].includes(normalized)
  )
    return normalized as MediaUsage;
  if (kind === "video") return "video";
  if (kind === "document") return "document";
  return "gallery";
}

function normalizeOwnerType(value: unknown): MediaOwnerType {
  const raw = cleanStr(value).toLowerCase();
  const aliases: Record<string, MediaOwnerType> = {
    products: "product",
    product: "product",
    needs: "need",
    need: "need",
    ideas: "idea",
    idea: "idea",
    campaigns: "campaign",
    campaign: "campaign",
    hamrahi: "campaign",
    users: "user",
    user: "user",
    creators: "creator",
    creator: "creator",
    admin: "admin",
    none: "none",
    "": "none",
  };
  return aliases[raw] ?? "none";
}

function originalExtension(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return /^[a-z0-9]{1,8}$/.test(ext) ? ext : "";
}

function extensionForMime(mime: string): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "image/gif") return "gif";
  if (mime === "video/mp4") return "mp4";
  if (mime === "video/webm") return "webm";
  if (mime === "application/pdf") return "pdf";
  return "bin";
}

function safeTitle(value: unknown, fallback: string): string {
  const title = cleanStr(value);
  return title ? title.slice(0, 160) : fallback.slice(0, 160);
}

function toTags(value: unknown): string[] {
  if (Array.isArray(value))
    return value.map(cleanStr).filter(Boolean).slice(0, 12);
  return cleanStr(value)
    .split(/[،,\n]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 12);
}

function localPublicUrlFor(parts: {
  year: string;
  month: string;
  kind: MediaKind;
  fileName: string;
}) {
  return `${PUBLIC_ROOT}/${parts.year}/${parts.month}/${parts.kind}/${parts.fileName}`;
}

function storageProvider(): StorageProvider {
  return mediaStorageProvider();
}

function blobPathFor(
  parts: {
    year: string;
    month: string;
    kind: MediaKind;
    fileName: string;
  },
  access: "public" | "private",
) {
  const prefix = access === "private" ? BLOB_PRIVATE_BASE_PATH : BLOB_PUBLIC_BASE_PATH;
  return `${prefix}/${parts.year}/${parts.month}/${parts.kind}/${parts.fileName}`;
}

function isVercelBlobUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname;
    return (
      hostname === "blob.vercel-storage.com" ||
      hostname.endsWith(".blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

async function persistMediaFile(args: {
  file: File;
  buffer: Buffer;
  year: string;
  month: string;
  kind: MediaKind;
  fileName: string;
  mediaId: string;
  access: "public" | "private";
}): Promise<StoredMedia> {
  const provider = storageProvider();

  if (provider === "supabase-storage") {
    const pathname = blobPathFor(args, args.access);
    const stored = await uploadSupabaseStorageObject(
      args.access,
      pathname,
      args.buffer,
      args.file.type,
      args.access === "private" ? 60 : 60 * 60 * 24 * 30,
      true,
    );
    return {
      provider,
      access: args.access,
      url:
        args.access === "private"
          ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
          : stored.url,
      pathname,
      contentType: args.file.type,
    };
  }

  if (provider === "vercel-blob") {
    const pathname = blobPathFor(args, args.access);
    const blobAuth =
      args.access === "private"
        ? requirePrivateBlobCommandOptions()
        : requirePublicBlobCommandOptions();
    try {
      const blob = await put(pathname, args.file, {
        access: args.access,
        allowOverwrite: true,
        cacheControlMaxAge:
          args.access === "private" ? 60 : 60 * 60 * 24 * 30,
        ...blobAuth,
      });

      return {
        provider,
        access: args.access,
        url:
          args.access === "private"
            ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
            : blob.url,
        pathname: blob.pathname,
        downloadUrl: args.access === "public" ? blob.downloadUrl : undefined,
        contentType: args.file.type,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `آپلود روی Vercel Blob ناموفق بود. برای قرنطینه اتصال BLOB_PRIVATE_STORE_ID (OIDC) و برای فایل عمومی توکن/Store عمومی را بررسی کن. جزئیات: ${message}`,
      );
    }
  }

  if (process.env.VERCEL === "1") {
    throw new Error(
      "روی Vercel نمی‌شود فایل را داخل دیسک موقت به‌عنوان Storage دائمی نگه داشت. Vercel Blob را فعال کن.",
    );
  }

  const root = args.access === "private" ? PRIVATE_UPLOAD_ROOT : UPLOAD_ROOT;
  const dir = path.join(root, args.year, args.month, args.kind);
  const fullPath = path.join(dir, args.fileName);
  await mkdir(dir, { recursive: true });
  try {
    await stat(fullPath);
  } catch {
    await writeFile(fullPath, args.buffer, { flag: "wx" });
  }

  return {
    provider,
    access: args.access,
    url:
      args.access === "private"
        ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
        : localPublicUrlFor(args),
    pathname: path.relative(root, fullPath).split(path.sep).join("/"),
    contentType: args.file.type,
  };
}

async function persistProcessedPath(args: {
  filePath: string;
  mimeType: string;
  year: string;
  month: string;
  kind: MediaKind;
  fileName: string;
  mediaId: string;
  access: "public" | "private";
}): Promise<StoredMedia> {
  const provider = storageProvider();
  if (provider === "supabase-storage") {
    const pathname = blobPathFor(args, args.access);
    const body = await readFile(args.filePath);
    const stored = await uploadSupabaseStorageObject(
      args.access,
      pathname,
      body,
      args.mimeType,
      args.access === "private" ? 60 : 60 * 60 * 24 * 30,
      true,
    );
    return {
      provider,
      access: args.access,
      url:
        args.access === "private"
          ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
          : stored.url,
      pathname,
      contentType: args.mimeType,
    };
  }

  if (provider === "vercel-blob") {
    const pathname = blobPathFor(args, args.access);
    const auth =
      args.access === "private"
        ? requirePrivateBlobCommandOptions()
        : requirePublicBlobCommandOptions();
    const body = createReadStream(args.filePath);
    const blob = await put(pathname, body, {
      access: args.access,
      allowOverwrite: true,
      contentType: args.mimeType,
      cacheControlMaxAge:
        args.access === "private" ? 60 : 60 * 60 * 24 * 30,
      ...auth,
    });
    return {
      provider,
      access: args.access,
      url:
        args.access === "private"
          ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
          : blob.url,
      pathname: blob.pathname,
      downloadUrl: args.access === "public" ? blob.downloadUrl : undefined,
      contentType: args.mimeType,
    };
  }
  if (process.env.VERCEL === "1") {
    throw new Error("Worker روی Vercel Function نمی‌تواند Storage محلی دائمی استفاده کند.");
  }
  const root = args.access === "private" ? PRIVATE_UPLOAD_ROOT : UPLOAD_ROOT;
  const dir = path.join(root, args.year, args.month, args.kind);
  const fullPath = path.join(dir, args.fileName);
  await mkdir(dir, { recursive: true });
  await copyFile(args.filePath, fullPath);
  return {
    provider,
    access: args.access,
    url:
      args.access === "private"
        ? `/api/media/private/${encodeURIComponent(args.mediaId)}`
        : localPublicUrlFor(args),
    pathname: path.relative(root, fullPath).split(path.sep).join("/"),
    contentType: args.mimeType,
  };
}

function localPrivatePathFromStoragePath(storagePath: string) {
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) return null;
  const full = path.join(PRIVATE_UPLOAD_ROOT, normalized);
  return full.startsWith(PRIVATE_UPLOAD_ROOT) ? full : null;
}

async function storedMediaAvailability(record: JsonRecord): Promise<boolean | null> {
  const provider = (cleanStr(record.storageProvider) || (supabaseStoragePathFromPublicUrl(url) ? "supabase-storage" : (isVercelBlobUrl(url) ? "vercel-blob" : "local"))) as StorageProvider;
  const access = cleanStr(record.storageAccess) === "private" ? "private" : "public";
  const url = cleanStr(record.url ?? record.publicUrl);
  const pathname = cleanStr(record.pathname ?? record.storagePath);
  if (provider === "local") {
    const full =
      access === "private"
        ? localPrivatePathFromStoragePath(pathname)
        : localPathFromUrl(url);
    if (!full) return false;
    try {
      await stat(full);
      return true;
    } catch {
      return false;
    }
  }

  if (provider === "supabase-storage" || supabaseStoragePathFromPublicUrl(url)) {
    const target = pathname || supabaseStoragePathFromPublicUrl(url) || "";
    if (!target) return false;
    try {
      return await headSupabaseStorageObject(access, target);
    } catch {
      return null;
    }
  }

  const blobAuth =
    access === "private"
      ? privateBlobCommandOptions()
      : publicBlobCommandOptions();
  const target = pathname || (isVercelBlobUrl(url) ? url : "");
  if (!target) return false;
  try {
    if (blobAuth) {
      await head(target, {
        ...blobAuth,
        abortSignal: AbortSignal.timeout(8_000),
      });
      return true;
    }
    if (access === "public" && url) {
      const response = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      if (response.ok) return true;
      if (response.status === 404 || response.status === 410) return false;
    }
    return null;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/404|not found/i.test(message)) return false;
    return null;
  }
}

async function deleteStoredMedia(record: JsonRecord) {
  const url = cleanStr(record.url ?? record.publicUrl);
  const pathname = cleanStr(record.pathname ?? record.storagePath);
  const provider = cleanStr(record.storageProvider);
  const access = cleanStr(record.storageAccess) === "private" ? "private" : "public";

  if (provider === "supabase-storage" || supabaseStoragePathFromPublicUrl(url)) {
    const target = pathname || supabaseStoragePathFromPublicUrl(url) || "";
    if (target) {
      await deleteSupabaseStorageObject(access, target).catch((error) =>
        console.warn("Media delete: Supabase Storage deletion skipped:", error),
      );
    }
    const variantPaths = [
      cleanStr(record.posterUrl),
      cleanStr(record.thumbnailUrl),
    ]
      .map((variant) => supabaseStoragePathFromPublicUrl(variant))
      .filter((variant): variant is string => Boolean(variant));
    await Promise.all(
      variantPaths.map((variant) =>
        deleteSupabaseStorageObject("public", variant).catch((error) =>
          console.warn("Supabase media variant delete skipped", error),
        ),
      ),
    );
    return;
  }

  if (provider === "vercel-blob" || isVercelBlobUrl(url)) {
    const target = pathname || (isVercelBlobUrl(url) ? url : "");
    if (target) {
      try {
        const blobAuth =
          access === "private"
            ? requirePrivateBlobCommandOptions()
            : requirePublicBlobCommandOptions();
        await del(target, { ...blobAuth });
      } catch (error) {
        console.warn(
          "Media delete: Vercel Blob deletion skipped:",
          error instanceof Error ? error.message : error,
        );
      }
    }
    const variantUrls = [
      cleanStr(record.posterUrl),
      cleanStr(record.thumbnailUrl),
    ].filter(isVercelBlobUrl);
    if (variantUrls.length) {
      const publicAuth = requirePublicBlobCommandOptions();
      await Promise.all(
        variantUrls.map((variant) =>
          del(variant, { ...publicAuth }).catch((error) =>
            console.warn("Media variant delete skipped", error),
          ),
        ),
      );
    }
    return;
  }

  const full =
    access === "private"
      ? localPrivatePathFromStoragePath(pathname)
      : localPathFromUrl(url);
  if (full) {
    try {
      await unlink(full);
    } catch {}
  }
}

async function findMediaRecordByUrl(
  url: string,
): Promise<{ id: string; data: JsonRecord } | null> {
  const target = cleanStr(url);
  if (!target) return null;
  const row = await prisma.adminRecord.findFirst({
    where: {
      entity: MEDIA_ENTITY,
      OR: [
        { data: { path: ["url"], equals: target } },
        { data: { path: ["publicUrl"], equals: target } },
        { data: { path: ["downloadUrl"], equals: target } },
        { data: { path: ["pathname"], equals: target } },
        { data: { path: ["storagePath"], equals: target } },
      ],
    },
    select: { recordId: true, data: true },
    orderBy: { updatedAt: "desc" },
  });
  return row
    ? { id: row.recordId, data: (row.data ?? {}) as JsonRecord }
    : null;
}

async function audit(
  ctx: MediaUploadContext,
  args: {
    actionType: string;
    targetId: string;
    before?: unknown;
    after?: unknown;
    reason?: string;
  },
) {
  await writeAdminAudit(
    {
      actorAdminId: ctx.actorAdminId,
      actorEmail: ctx.actorEmail ?? (ctx.userId ? `user:${ctx.userId}` : "system"),
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    },
    {
      actionType: args.actionType,
      targetEntity: MEDIA_ENTITY,
      targetId: args.targetId,
      before: args.before,
      after: args.after,
      reason: args.reason,
    },
  );
}

async function getMediaRecord(id: string): Promise<JsonRecord | null> {
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } },
  });
  return row?.data as JsonRecord | null;
}

async function upsertMediaRecord(record: JsonRecord) {
  const id = cleanStr(record.id);
  const pathname = cleanStr(record.pathname ?? record.storagePath);
  const mimeType = cleanStr(record.mimeType);
  const numeric = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
  };
  const optionalNumeric = (value: unknown) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  };
  const workspaceId = cleanStr(record.workspaceId) || null;
  const assetData = id && pathname && mimeType ? {
    uploadSessionId: cleanStr(record.uploadSessionId) || null,
    uploaderUserId: cleanStr(record.uploaderUserId) || null,
    workspaceId,
    ownerType: cleanStr(record.ownerType ?? record.entityType) || "none",
    ownerId: cleanStr(record.ownerId ?? record.entityId),
    assetType: cleanStr(record.assetType ?? record.kind) || "image",
    usageContext: cleanStr(record.usageContext ?? record.usage) || "other",
    storageProvider: cleanStr(record.storageProvider) || "local",
    storageAccess:
      cleanStr(record.storageAccess) === "private" ? "private" : "public",
    pathname,
    url: cleanStr(record.url),
    publicUrl: cleanStr(record.publicUrl) || null,
    posterUrl: cleanStr(record.posterUrl) || null,
    thumbnailUrl: cleanStr(record.thumbnailUrl) || null,
    mimeType,
    originalName: cleanStr(record.originalName) || "upload",
    storedName: cleanStr(record.storedName) || path.basename(pathname),
    size: numeric(record.size),
    sourceSize: numeric(record.sourceSize ?? record.size),
    sha256: cleanStr(record.sha256) || "unknown",
    width: optionalNumeric(record.width),
    height: optionalNumeric(record.height),
    durationSeconds: optionalNumeric(record.durationSeconds ?? record.duration),
    status: cleanStr(record.status) || "pending_review",
    reviewStatus: cleanStr(record.reviewStatus) || "pending_review",
    riskLevel: cleanStr(record.riskLevel) || "low",
    publicVisibility: cleanStr(record.publicVisibility) || "hidden",
    reportCount: numeric(record.reportCount),
    rejectionReason: cleanStr(record.rejectionReason) || null,
    retentionUntil:
      cleanStr(record.retentionUntil) &&
      Number.isFinite(new Date(cleanStr(record.retentionUntil)).getTime())
        ? new Date(cleanStr(record.retentionUntil))
        : null,
    deletedAt:
      cleanStr(record.deletedAt) &&
      Number.isFinite(new Date(cleanStr(record.deletedAt)).getTime())
        ? new Date(cleanStr(record.deletedAt))
        : null,
    metadata: record as Prisma.InputJsonValue,
  } : null;

  await prisma.$transaction(async (tx) => {
    if (assetData?.workspaceId && !assetData.deletedAt) {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-workspace-storage:${assetData.workspaceId}`}))`;
      await assertWorkspaceStorageCapacityInTransaction(tx, {
        workspaceId: assetData.workspaceId,
        nextAssetBytes: assetData.size,
        replacingMediaId: id,
      });
    }

    await tx.adminRecord.upsert({
      where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } },
      create: {
        entity: MEDIA_ENTITY,
        recordId: id,
        data: record as Prisma.InputJsonValue,
        status: cleanStr(record.status),
        riskLevel: cleanStr(record.riskLevel) || "low",
      },
      update: {
        data: record as Prisma.InputJsonValue,
        status: cleanStr(record.status),
        riskLevel: cleanStr(record.riskLevel) || "low",
      },
    });

    if (assetData) {
      await tx.mediaAsset.upsert({
        where: { id },
        create: { id, ...assetData },
        update: assetData,
      });
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  return record;
}

function isLocalUploadUrl(url: string): boolean {
  return (
    url.startsWith(`${PUBLIC_ROOT}/`) &&
    !url.includes("..") &&
    !url.includes("\\")
  );
}

function localPathFromUrl(url: string): string | null {
  if (!isLocalUploadUrl(url)) return null;
  const relative = decodeURIComponent(url.slice(PUBLIC_ROOT.length + 1));
  const full = path.join(UPLOAD_ROOT, relative);
  if (!full.startsWith(UPLOAD_ROOT)) return null;
  return full;
}

function appendGallery(current: unknown, item: JsonRecord) {
  const gallery = Array.isArray(current)
    ? current.filter((x): x is JsonRecord =>
        Boolean(x && typeof x === "object"),
      )
    : [];
  if (!gallery.some((x) => cleanStr(x.src) === cleanStr(item.src)))
    gallery.push(item);
  return gallery;
}

function mediaGalleryImageCount(value: unknown) {
  if (!Array.isArray(value)) return 0;
  const urls = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as JsonRecord;
    const type = cleanStr(row.type).toLowerCase();
    if (type && type !== "image") continue;
    const url = cleanStr(row.src ?? row.url);
    if (url) urls.add(url);
  }
  return urls.size;
}

async function attachToEntity(record: JsonRecord) {
  if (cleanStr(record.storageAccess) === "private") return;
  const ownerType = normalizeOwnerType(record.ownerType ?? record.entityType);
  const ownerId = cleanStr(record.ownerId ?? record.entityId);
  const usage = normalizeUsage(
    record.usageContext ?? record.usage,
    normalizeKind(record.assetType ?? record.kind),
  );
  const url = cleanStr(record.url);
  if (
    !url ||
    !ownerId ||
    ownerType === "none" ||
    ownerType === "admin" ||
    ownerType === "user" ||
    ownerType === "creator"
  )
    return;

  const galleryItem = {
    src: url,
    alt: cleanStr(record.altText) || cleanStr(record.title),
    title: cleanStr(record.title),
    type: normalizeKind(record.assetType ?? record.kind),
  };

  if (ownerType === "product") {
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { id: true },
    });
    if (!product) return;

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-product-gallery:${product.id}`}))`;
      const current = await tx.product.findUnique({
        where: { id: product.id },
        select: {
          id: true,
          gallery: true,
          metadata: true,
          coverImage: true,
          videoUrl: true,
          ownerWorkspaceId: true,
        },
      });
      if (!current) return;
      const meta = { ...((current.metadata ?? {}) as JsonRecord) };

      if (usage === "icon") {
        await tx.product.update({
          where: { id: current.id },
          data: {
            metadata: {
              ...meta,
              iconImage: url,
              icon: url,
              logo: url,
            } as Prisma.InputJsonValue,
          },
        });
        return;
      }
      if (usage === "badge") return;

      const nextGallery = appendGallery(current.gallery, galleryItem);
      if (usage === "gallery" || usage === "cover") {
        const limits = current.ownerWorkspaceId
          ? await getEffectiveWorkspaceLimitsInTransaction(tx, current.ownerWorkspaceId)
          : getPlanLimits("free");
        const currentCount = mediaGalleryImageCount(current.gallery);
        const nextCount = mediaGalleryImageCount(nextGallery);
        if (isQuotaIncreaseBlocked({
          current: currentCount,
          next: nextCount,
          limit: limits.productGalleryImages,
        })) {
          throw new WorkspaceQuotaExceededError(
            `گالری محصول در پلن فعلی حداکثر ${limits.productGalleryImages.toLocaleString("fa-IR")} تصویر دارد.`,
            limits.productGalleryImages,
            currentCount,
          );
        }
      }

      await tx.product.update({
        where: { id: current.id },
        data: {
          coverImage: usage === "cover" ? url : current.coverImage,
          videoUrl: usage === "video" ? url : current.videoUrl,
          gallery: nextGallery as Prisma.InputJsonValue,
          metadata: {
            ...meta,
            gallery: nextGallery,
            coverImage: usage === "cover" ? url : current.coverImage,
            videoUrl: usage === "video" ? url : current.videoUrl,
          } as Prisma.InputJsonValue,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return;
  }

  if (ownerType === "need" || ownerType === "idea") {
    const need = await prisma.need.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
    });
    if (!need) return;
    const meta = ((need.metadata ?? {}) as JsonRecord) ?? {};
    const nextGallery = appendGallery(meta.gallery, galleryItem);
    const nextMeta: JsonRecord = { ...meta, gallery: nextGallery };
    if (usage === "cover")
      Object.assign(nextMeta, { image: url, cover: url, coverImage: url });
    if (usage === "video") nextMeta.videoUrl = url;
    await prisma.need.update({
      where: { id: need.id },
      data: { metadata: nextMeta as Prisma.InputJsonValue },
    });
    return;
  }

  if (ownerType === "campaign") {
    const campaign = await prisma.campaign.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
    });
    if (!campaign) return;
    const meta = ((campaign.metadata ?? {}) as JsonRecord) ?? {};
    const nextGallery = appendGallery(meta.gallery, galleryItem);
    const nextMeta: JsonRecord = { ...meta, gallery: nextGallery };
    if (usage === "cover")
      Object.assign(nextMeta, { image: url, cover: url, coverImage: url });
    if (usage === "video") nextMeta.videoUrl = url;
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { metadata: nextMeta as Prisma.InputJsonValue },
    });
  }
}


export async function getManagedMediaById(idRaw: string): Promise<JsonRecord | null> {
  const id = cleanStr(idRaw);
  if (!id) return null;
  return getMediaRecord(id);
}



const mediaDisplayUserSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  phone: true,
} as const;

type MediaDisplayUser = {
  id: string;
  name: string | null;
  username: string | null;
  email: string | null;
  phone: string | null;
};

function mediaDisplayUserName(user: MediaDisplayUser | null | undefined) {
  return cleanStr(user?.name) || cleanStr(user?.username) || cleanStr(user?.email) || cleanStr(user?.phone);
}

export async function enrichAdminMediaRows(rows: JsonRecord[]) {
  if (!rows.length) return rows;

  const userIds = new Set<string>();
  const adminIds = new Set<string>();
  const productIds = new Set<string>();
  const needIds = new Set<string>();
  const campaignIds = new Set<string>();
  const creatorIds = new Set<string>();

  for (const row of rows) {
    const ownerType = normalizeOwnerType(row.ownerType ?? row.entityType);
    const ownerId = cleanStr(row.ownerId ?? row.entityId);
    const uploadedByType = cleanStr(row.uploadedByType).toLowerCase();
    const uploadedById = cleanStr(row.uploadedById);
    const uploaderUserId = cleanStr(row.uploaderUserId) || (uploadedByType === "user" ? uploadedById : "");

    if (ownerType === "user" && ownerId) userIds.add(ownerId);
    if (ownerType === "admin" && ownerId) adminIds.add(ownerId);
    if (ownerType === "product" && ownerId) productIds.add(ownerId);
    if ((ownerType === "need" || ownerType === "idea") && ownerId) needIds.add(ownerId);
    if (ownerType === "campaign" && ownerId) campaignIds.add(ownerId);
    if (ownerType === "creator" && ownerId) creatorIds.add(ownerId);
    if (uploaderUserId) userIds.add(uploaderUserId);
    if (uploadedByType === "admin" && uploadedById) adminIds.add(uploadedById);
    if (!uploadedByType && !cleanStr(row.uploaderUserId) && uploadedById) {
      userIds.add(uploadedById);
      adminIds.add(uploadedById);
    }
  }

  const productWhere = productIds.size
    ? { OR: [{ id: { in: Array.from(productIds) } }, { slug: { in: Array.from(productIds) } }] }
    : { id: { in: [] as string[] } };
  const needWhere = needIds.size
    ? { OR: [{ id: { in: Array.from(needIds) } }, { slug: { in: Array.from(needIds) } }] }
    : { id: { in: [] as string[] } };
  const campaignWhere = campaignIds.size
    ? { OR: [{ id: { in: Array.from(campaignIds) } }, { slug: { in: Array.from(campaignIds) } }] }
    : { id: { in: [] as string[] } };
  const creatorWhere = creatorIds.size
    ? { OR: [{ id: { in: Array.from(creatorIds) } }, { userId: { in: Array.from(creatorIds) } }] }
    : { id: { in: [] as string[] } };

  const [users, admins, products, needs, campaigns, creators] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: Array.from(userIds) } },
      select: mediaDisplayUserSelect,
    }),
    prisma.adminUser.findMany({
      where: { id: { in: Array.from(adminIds) } },
      select: { id: true, name: true, email: true },
    }),
    prisma.product.findMany({
      where: productWhere,
      select: {
        id: true,
        slug: true,
        title: true,
        creatorId: true,
        createdByUserId: true,
        creator: { select: mediaDisplayUserSelect },
        createdBy: { select: mediaDisplayUserSelect },
        ownerWorkspace: {
          select: {
            displayName: true,
            createdByUserId: true,
            createdBy: { select: mediaDisplayUserSelect },
          },
        },
      },
    }),
    prisma.need.findMany({
      where: needWhere,
      select: {
        id: true,
        slug: true,
        title: true,
        contentKind: true,
        authorUserId: true,
        createdByUserId: true,
        author: { select: mediaDisplayUserSelect },
        createdBy: { select: mediaDisplayUserSelect },
        ownerWorkspace: {
          select: {
            displayName: true,
            createdByUserId: true,
            createdBy: { select: mediaDisplayUserSelect },
          },
        },
      },
    }),
    prisma.campaign.findMany({
      where: campaignWhere,
      select: {
        id: true,
        slug: true,
        title: true,
        creatorId: true,
        createdByUserId: true,
        creator: { select: mediaDisplayUserSelect },
        createdBy: { select: mediaDisplayUserSelect },
        ownerWorkspace: {
          select: {
            displayName: true,
            createdByUserId: true,
            createdBy: { select: mediaDisplayUserSelect },
          },
        },
      },
    }),
    prisma.creator.findMany({
      where: creatorWhere,
      select: {
        id: true,
        userId: true,
        brandName: true,
        user: { select: mediaDisplayUserSelect },
        workspace: {
          select: {
            displayName: true,
            createdByUserId: true,
            createdBy: { select: mediaDisplayUserSelect },
          },
        },
      },
    }),
  ]);

  const userMap = new Map(users.map((user) => [user.id, user]));
  const adminMap = new Map(admins.map((admin) => [admin.id, admin]));
  const productMap = new Map<string, (typeof products)[number]>();
  const needMap = new Map<string, (typeof needs)[number]>();
  const campaignMap = new Map<string, (typeof campaigns)[number]>();
  const creatorMap = new Map<string, (typeof creators)[number]>();

  for (const item of products) {
    productMap.set(item.id, item);
    productMap.set(item.slug, item);
  }
  for (const item of needs) {
    needMap.set(item.id, item);
    needMap.set(item.slug, item);
  }
  for (const item of campaigns) {
    campaignMap.set(item.id, item);
    campaignMap.set(item.slug, item);
  }
  for (const item of creators) {
    creatorMap.set(item.id, item);
    if (item.userId) creatorMap.set(item.userId, item);
  }

  return rows.map((row) => {
    const ownerType = normalizeOwnerType(row.ownerType ?? row.entityType);
    const ownerId = cleanStr(row.ownerId ?? row.entityId);
    const uploadedByType = cleanStr(row.uploadedByType).toLowerCase();
    const uploadedById = cleanStr(row.uploadedById);
    const fallbackUploaderId = !uploadedByType && !cleanStr(row.uploaderUserId) ? uploadedById : "";
    const uploaderUserId = cleanStr(row.uploaderUserId)
      || (uploadedByType === "user" ? uploadedById : "")
      || (fallbackUploaderId && userMap.has(fallbackUploaderId) ? fallbackUploaderId : "");
    const uploaderAdminId = uploadedByType === "admin"
      ? uploadedById
      : fallbackUploaderId && !uploaderUserId
        ? fallbackUploaderId
        : "";
    const uploaderUser = userMap.get(uploaderUserId);
    const uploaderAdmin = adminMap.get(uploaderAdminId);

    let ownerTitle = "";
    let ownerUserId = "";
    let ownerUserName = "";
    let ownerWorkspaceName = "";

    if (ownerType === "user") {
      const owner = userMap.get(ownerId);
      ownerTitle = mediaDisplayUserName(owner);
      ownerUserId = owner?.id ?? ownerId;
      ownerUserName = mediaDisplayUserName(owner);
    } else if (ownerType === "admin") {
      const owner = adminMap.get(ownerId);
      ownerTitle = cleanStr(owner?.name) || cleanStr(owner?.email) || ownerId;
    } else if (ownerType === "product") {
      const owner = productMap.get(ownerId);
      if (owner) {
        const ownerUser = owner.creator ?? owner.ownerWorkspace?.createdBy ?? owner.createdBy;
        ownerTitle = owner.title;
        ownerUserId = ownerUser?.id ?? owner.creatorId ?? owner.ownerWorkspace?.createdByUserId ?? owner.createdByUserId ?? "";
        ownerUserName = mediaDisplayUserName(ownerUser);
        ownerWorkspaceName = cleanStr(owner.ownerWorkspace?.displayName);
      }
    } else if (ownerType === "need" || ownerType === "idea") {
      const owner = needMap.get(ownerId);
      if (owner) {
        const ownerUser = owner.author ?? owner.ownerWorkspace?.createdBy ?? owner.createdBy;
        ownerTitle = owner.title;
        ownerUserId = ownerUser?.id ?? owner.authorUserId ?? owner.ownerWorkspace?.createdByUserId ?? owner.createdByUserId ?? "";
        ownerUserName = mediaDisplayUserName(ownerUser);
        ownerWorkspaceName = cleanStr(owner.ownerWorkspace?.displayName);
      }
    } else if (ownerType === "campaign") {
      const owner = campaignMap.get(ownerId);
      if (owner) {
        const ownerUser = owner.creator ?? owner.ownerWorkspace?.createdBy ?? owner.createdBy;
        ownerTitle = owner.title;
        ownerUserId = ownerUser?.id ?? owner.creatorId ?? owner.ownerWorkspace?.createdByUserId ?? owner.createdByUserId ?? "";
        ownerUserName = mediaDisplayUserName(ownerUser);
        ownerWorkspaceName = cleanStr(owner.ownerWorkspace?.displayName);
      }
    } else if (ownerType === "creator") {
      const owner = creatorMap.get(ownerId);
      if (owner) {
        const ownerUser = owner.user ?? owner.workspace?.createdBy;
        ownerTitle = cleanStr(owner.brandName) || cleanStr(owner.workspace?.displayName);
        ownerUserId = ownerUser?.id ?? owner.userId ?? owner.workspace?.createdByUserId ?? "";
        ownerUserName = mediaDisplayUserName(ownerUser);
        ownerWorkspaceName = cleanStr(owner.workspace?.displayName);
      }
    }

    const uploaderName = mediaDisplayUserName(uploaderUser)
      || cleanStr(uploaderAdmin?.name)
      || (uploaderAdminId ? "مدیر پنل" : "");

    return {
      ...row,
      ownerTitle,
      ownerUserId,
      ownerUserName,
      ownerWorkspaceName,
      uploaderUserId,
      uploaderName,
      uploadedByType: uploaderUserId ? "user" : uploaderAdminId ? "admin" : uploadedByType,
    };
  });
}

export async function findManagedMediaByUrl(urlRaw: string): Promise<JsonRecord | null> {
  const url = cleanStr(urlRaw);
  if (!url) return null;
  const row = await prisma.adminRecord.findFirst({
    where: {
      entity: MEDIA_ENTITY,
      OR: [
        { data: { path: ["url"], equals: url } },
        { data: { path: ["publicUrl"], equals: url } },
        { data: { path: ["downloadUrl"], equals: url } },
      ],
    },
    select: { data: true },
  });
  return row ? ((row.data ?? {}) as JsonRecord) : null;
}

function collectManagedUrls(value: unknown, urls = new Set<string>()) {
  if (typeof value === "string") {
    const candidate = value.trim();
    if (candidate.startsWith("/") || /^https?:\/\//i.test(candidate)) urls.add(candidate);
    return urls;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectManagedUrls(item, urls);
    return urls;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value as JsonRecord)) collectManagedUrls(item, urls);
  }
  return urls;
}

export async function markManagedMediaAttachedFromValue(value: unknown) {
  const urls = Array.from(collectManagedUrls(value)).slice(0, 100);
  const now = new Date();
  let updated = 0;
  for (const url of urls) {
    const row = await prisma.adminRecord.findFirst({
      where: {
        entity: MEDIA_ENTITY,
        OR: [
          { data: { path: ["url"], equals: url } },
          { data: { path: ["publicUrl"], equals: url } },
          { data: { path: ["downloadUrl"], equals: url } },
        ],
      },
      select: { id: true, recordId: true, data: true },
    });
    if (!row) continue;
    const data = (row.data ?? {}) as JsonRecord;
    const privateMedia = cleanStr(data.storageAccess) === "private";
    const nextStatus = cleanStr(data.status) === "removed" ? "removed" : "approved";
    const nextVisibility =
      nextStatus === "removed"
        ? "hidden"
        : privateMedia
          ? "private"
          : "public";
    const nextData: JsonRecord = {
      ...data,
      status: nextStatus,
      reviewStatus: nextStatus,
      attachmentStatus: privateMedia ? "private" : "attached",
      pendingAttachmentAt: null,
      attachedAt: privateMedia ? cleanStr(data.attachedAt) || null : cleanStr(data.attachedAt) || now.toISOString(),
      publicVisibility: nextVisibility,
      updatedAt: fa(now),
    };
    await prisma.$transaction(async (tx) => {
      await tx.adminRecord.update({
        where: { id: row.id },
        data: {
          status: nextStatus,
          data: nextData as Prisma.InputJsonValue,
        },
      });
      await tx.mediaAsset.updateMany({
        where: { id: row.recordId },
        data: {
          status: nextStatus,
          reviewStatus: nextStatus,
          publicVisibility: nextVisibility,
          metadata: nextData as Prisma.InputJsonValue,
        },
      });
    });
    updated += 1;
  }
  return updated;
}

export async function reassignUserManagedMediaOwnerFromValue(input: {
  value: unknown;
  userId: string;
  ownerType: MediaOwnerType;
  ownerId: string;
}) {
  const userId = cleanStr(input.userId);
  const ownerType = normalizeOwnerType(input.ownerType);
  const ownerId = cleanStr(input.ownerId);
  if (!userId || !ownerId || ownerType === "none" || ownerType === "admin") return 0;

  const urls = Array.from(collectManagedUrls(input.value)).slice(0, 100);
  const now = new Date();
  let updated = 0;
  for (const url of urls) {
    const row = await prisma.adminRecord.findFirst({
      where: {
        entity: MEDIA_ENTITY,
        OR: [
          { data: { path: ["url"], equals: url } },
          { data: { path: ["publicUrl"], equals: url } },
          { data: { path: ["downloadUrl"], equals: url } },
        ],
      },
      select: { id: true, recordId: true, data: true },
    });
    if (!row) continue;
    const data = (row.data ?? {}) as JsonRecord;
    const currentOwnerType = normalizeOwnerType(data.ownerType ?? data.entityType);
    const currentOwnerId = cleanStr(data.ownerId ?? data.entityId);
    const userOwned = currentOwnerType === "user" && currentOwnerId === userId;
    const alreadyAttachedToTarget = currentOwnerType === ownerType && currentOwnerId === ownerId;
    if (
      cleanStr(data.uploadedByType) !== "user" ||
      cleanStr(data.uploaderUserId ?? data.uploadedById) !== userId ||
      cleanStr(data.status) === "removed" ||
      cleanStr(data.storageAccess) === "private" ||
      (!userOwned && !alreadyAttachedToTarget)
    ) continue;

    const nextData: JsonRecord = {
      ...data,
      ownerType,
      ownerId,
      entityType: ownerType,
      entityId: ownerId,
      attachmentStatus: "attached",
      pendingAttachmentAt: null,
      attachedAt: cleanStr(data.attachedAt) || now.toISOString(),
      updatedAt: fa(now),
    };

    await prisma.$transaction(async (tx) => {
      await tx.adminRecord.update({
        where: { id: row.id },
        data: { data: nextData as Prisma.InputJsonValue },
      });
      await tx.mediaAsset.updateMany({
        where: { id: row.recordId },
        data: {
          ownerType,
          ownerId,
          metadata: nextData as Prisma.InputJsonValue,
        },
      });
    });
    updated += 1;
  }
  return updated;
}

export async function validateUserOwnedMediaUrl(input: {
  url: string;
  userId: string;
  usage?: MediaUsage;
}): Promise<boolean> {
  const record = await findManagedMediaByUrl(input.url);
  if (!record) return false;
  const ownerType = normalizeOwnerType(record.ownerType ?? record.entityType);
  const ownerId = cleanStr(record.ownerId ?? record.entityId);
  const uploaderUserId = cleanStr(record.uploaderUserId ?? record.uploadedById);
  const usage = normalizeUsage(record.usageContext ?? record.usage, normalizeKind(record.kind));
  return (
    cleanStr(record.status) !== "removed" &&
    cleanStr(record.storageAccess) !== "private" &&
    cleanStr(record.publicVisibility) !== "hidden" &&
    (ownerType === "user" ? ownerId === input.userId : uploaderUserId === input.userId) &&
    (!input.usage || usage === input.usage)
  );
}

export async function saveMediaUpload(
  file: File,
  raw: Record<string, unknown> = {},
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const prepared = await prepareMediaUpload(file, {
    production: isProductionRuntime(),
  });
  if (!prepared.ok) return prepared;
  return savePreparedMediaUpload(prepared.data, raw, ctx);
}

export function resolveTemporaryMediaOwner(input: {
  ownerType: MediaOwnerType;
  ownerId: string;
  userId?: string;
}) {
  if (
    input.userId &&
    input.ownerId === "self" &&
    (input.ownerType === "user" || input.ownerType === "creator")
  ) {
    return { ownerType: "user" as const, ownerId: input.userId };
  }
  return { ownerType: input.ownerType, ownerId: input.ownerId };
}

export async function saveProcessedMediaPath(
  processed: ProcessedMediaPath,
  raw: Record<string, unknown> = {},
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const usage = normalizeUsage(raw.usage ?? raw.usageContext, processed.kind);
  let ownerType = normalizeOwnerType(raw.entityType ?? raw.ownerType);
  let ownerId = cleanStr(raw.entityId ?? raw.ownerId);
  ({ ownerType, ownerId } = resolveTemporaryMediaOwner({
    ownerType,
    ownerId,
    userId: ctx.userId,
  }));
  const authorization: UserOwnerAuthorization =
    ctx.uploadedByType === "user" || ctx.userId
      ? await authorizeUserMediaOwner(ownerType, ownerId, ctx.userId)
      : { ok: true, canAttach: true };
  if (!authorization.ok) return authorization;
  if (authorization.canonicalOwnerId) ownerId = authorization.canonicalOwnerId;

  if (
    !Number.isSafeInteger(processed.size) ||
    processed.size <= 0 ||
    !/^[a-f0-9]{64}$/i.test(processed.sha256)
  ) {
    return { ok: false, status: 400, error: "خروجی Worker معتبر نیست." };
  }
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const access = isPrivateMediaUsage(usage) ? "private" : "public";
  const ownershipScope = `${ctx.actorAdminId ?? ctx.userId ?? "system"}:${ownerType}:${ownerId || "unbound"}:${access}`;
  const scopeHash = crypto
    .createHash("sha256")
    .update(ownershipScope)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  const ext = extensionForMime(processed.mimeType);
  const fileName = `${processed.sha256.slice(0, 18)}-${scopeHash.toLowerCase()}.${ext}`;
  const id = `MED-${processed.sha256.slice(0, 10).toUpperCase()}-${scopeHash}`;
  const existing = await getMediaRecord(id);
  const publicOutputBytes =
    processed.size +
    (processed.poster?.size ?? 0) +
    (processed.thumbnail?.size ?? 0);
  if (
    access === "public" &&
    !(await hasPublicStorageCapacity({
      additionalBytes: publicOutputBytes,
      replacingMediaId: id,
    }))
  ) {
    return {
      ok: false,
      status: 429,
      error: "سقف کل فضای عمومی سامانه تکمیل شده است.",
    };
  }
  let stored: StoredMedia;
  try {
    stored = await persistProcessedPath({
      filePath: processed.filePath,
      mimeType: processed.mimeType,
      year,
      month,
      kind: processed.kind,
      fileName,
      mediaId: id,
      access,
    });
  } catch (error) {
    return mediaInternalFailure(
      "worker-primary-storage",
      error,
      "ذخیره خروجی پردازش‌شده انجام نشد. کمی بعد دوباره تلاش کنید.",
    );
  }

  const storeVariant = async (
    variant:
      | ProcessedMediaPath["poster"]
      | ProcessedMediaPath["thumbnail"],
    suffix: string,
  ) => {
    if (!variant || access === "private") return "";
    const saved = await persistProcessedPath({
      filePath: variant.filePath,
      mimeType: variant.mimeType,
      year,
      month,
      kind: processed.kind,
      fileName: `${processed.sha256.slice(0, 18)}-${scopeHash.toLowerCase()}-${suffix}.${variant.extension}`,
      mediaId: id,
      access: "public",
    });
    return saved.url;
  };

  let posterUrl = "";
  let thumbnailUrl = "";
  try {
    [posterUrl, thumbnailUrl] = await Promise.all([
      storeVariant(processed.poster, "poster"),
      storeVariant(processed.thumbnail, "thumb"),
    ]);
  } catch (error) {
    await deleteStoredMedia({
      storageProvider: stored.provider,
      storageAccess: stored.access,
      pathname: stored.pathname,
      url: stored.url,
    });
    return mediaInternalFailure(
      "worker-variant-storage",
      error,
      "ذخیره نسخه‌های پردازش‌شده رسانه انجام نشد. کمی بعد دوباره تلاش کنید.",
    );
  }

  const riskLevel =
    cleanStr(raw.riskLevel) ||
    cleanStr(existing?.riskLevel) ||
    (usage === "evidence" ? "high" : "low");
  const reviewStatus =
    cleanStr(raw.reviewStatus) || cleanStr(raw.status) || "pending_review";
  const sensitive =
    access === "private" ||
    usage === "evidence" ||
    ["medium", "high", "critical"].includes(riskLevel);
  const publicVisibility =
    access === "private"
      ? "private"
      : sensitive && reviewStatus !== "approved"
        ? "hidden"
        : "public";
  const record: JsonRecord = {
    ...(existing ?? {}),
    id,
    uploadSessionId: ctx.uploadSessionId,
    title: safeTitle(raw.title, processed.sourceOriginalName),
    altText: cleanStr(raw.altText),
    caption: cleanStr(raw.caption),
    status: reviewStatus,
    reviewStatus,
    riskLevel,
    assetType: processed.kind,
    kind: processed.kind,
    usageContext: usage,
    usage,
    ownerType,
    ownerId,
    workspaceId: authorization.workspaceId ?? (cleanStr(existing?.workspaceId) || null),
    entityType: ownerType,
    entityId: ownerId,
    url: stored.url,
    publicUrl: access === "public" ? stored.url : "",
    posterUrl,
    thumbnailUrl,
    storageProvider: stored.provider,
    storageAccess: access,
    storagePath: stored.pathname,
    pathname: stored.pathname,
    originalName: processed.sourceOriginalName,
    sourceMimeType: processed.sourceMimeType,
    sourceSize: processed.sourceSize,
    storedName: fileName,
    mimeType: processed.mimeType,
    extension: ext,
    size: processed.size,
    sizeLabel: `${Math.ceil(processed.size / 1024).toLocaleString("fa-IR")} KB`,
    sha256: processed.sha256,
    publicVisibility,
    attachmentStatus:
      access === "private"
        ? "private"
        : authorization.canAttach && publicVisibility === "public"
          ? "attached"
          : "awaiting_review",
    ownershipStatus: cleanStr(raw.ownershipStatus) || "owned",
    uploadedByType: ctx.uploadedByType ?? (ctx.actorAdminId ? "admin" : "user"),
    uploadedById: ctx.actorAdminId ?? ctx.userId ?? "",
    uploaderUserId: ctx.userId ?? "",
    tags: toTags(raw.tags),
    checksumVerified: true,
    scanStatus: processed.scanStatus,
    retentionUntil:
      usage === "evidence"
        ? new Date(now.getTime() + 365 * 86_400_000).toISOString()
        : null,
    ...processed.metadata,
    updatedAt: fa(now),
    createdAt: cleanStr(existing?.createdAt) || fa(now),
  };
  try {
    await upsertMediaRecord(record);
    if (authorization.canAttach && publicVisibility === "public") {
      await attachToEntity(record);
    }
    await audit(ctx, {
      actionType: existing ? "media_worker_reuse" : "media_worker_complete",
      targetId: id,
      before: existing,
      after: record,
      reason: `خروجی پردازش‌شده Worker برای ${ownerType}:${ownerId}`,
    });
  } catch (error) {
    await deleteStoredMedia(record);
    if (error instanceof WorkspaceQuotaExceededError) {
      return { ok: false, status: 409, error: error.message };
    }
    return mediaInternalFailure(
      "worker-record-persist",
      error,
      "ثبت خروجی پردازش‌شده کامل نشد. جزئیات فنی فقط در لاگ سرور ثبت شده است.",
    );
  }
  return {
    ok: true,
    status: existing ? 200 : 201,
    message: "فایل در Worker پردازش و روی Storage نهایی ذخیره شد.",
    data: record,
  };
}

export async function savePreparedMediaUpload(
  prepared: PreparedMediaUpload,
  raw: Record<string, unknown> = {},
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const file = prepared.file;
  const buffer = prepared.buffer;
  const kind = prepared.kind as MediaKind;
  const usage = normalizeUsage(raw.usage ?? raw.usageContext, kind);
  let ownerType = normalizeOwnerType(raw.entityType ?? raw.ownerType);
  let ownerId = cleanStr(raw.entityId ?? raw.ownerId);
  // A new entity has no id yet. Bind temporary uploads to the authenticated
  // user and move them only after the entity creation transaction succeeds.
  ({ ownerType, ownerId } = resolveTemporaryMediaOwner({
    ownerType,
    ownerId,
    userId: ctx.userId,
  }));
  const userAuthorization: UserOwnerAuthorization =
    ctx.uploadedByType === "user" || ctx.userId
      ? await authorizeUserMediaOwner(ownerType, ownerId, ctx.userId)
      : { ok: true, canAttach: true };
  if (!userAuthorization.ok) return userAuthorization;
  if (userAuthorization.canonicalOwnerId) {
    ownerId = userAuthorization.canonicalOwnerId;
  }

  const originalName = cleanStr(prepared.sourceOriginalName) || "upload";
  const originalExt = originalExtension(originalName);
  if (DANGEROUS_EXTENSIONS.has(originalExt)) {
    return {
      ok: false,
      status: 400,
      error: "این نوع فایل به دلایل امنیتی مجاز نیست.",
    };
  }
  if (buffer.length <= 0 || buffer.length !== file.size) {
    return {
      ok: false,
      status: 400,
      error: "خروجی پردازش امن فایل معتبر نیست.",
    };
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const ext = extensionForMime(file.type);
  const storageAccess = isPrivateMediaUsage(usage) ? "private" : "public";
  const ownershipScope = `${ctx.actorAdminId ?? ctx.userId ?? "system"}:${ownerType}:${ownerId || "unbound"}:${storageAccess}`;
  const scopeHash = crypto
    .createHash("sha256")
    .update(ownershipScope)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  // Storage paths are ownership-scoped. Two users uploading identical bytes
  // must not share a Blob that one of them can later delete.
  const fileName = `${sha256.slice(0, 18)}-${scopeHash.toLowerCase()}.${ext}`;
  const id = `MED-${sha256.slice(0, 10).toUpperCase()}-${scopeHash}`;
  const existing = await getMediaRecord(id);
  const base: JsonRecord = existing ?? {};
  let stored: StoredMedia;
  let revivedMedia = false;
  let persistedNewObject = false;
  try {
    const currentProvider = storageProvider();
    const existingUrl = cleanStr(base.url);
    const existingProvider = (cleanStr(base.storageProvider) ||
      (isVercelBlobUrl(existingUrl) ? "vercel-blob" : (supabaseStoragePathFromPublicUrl(existingUrl) ? "supabase-storage" : "local"))) as StorageProvider;
    const existingAccess =
      cleanStr(base.storageAccess) === "private" ? "private" : "public";
    const existingAvailability = existing
      ? await storedMediaAvailability(base)
      : false;
    revivedMedia =
      Boolean(existing) &&
      (existingAvailability === false ||
        ["removed", "deleted"].includes(cleanStr(base.status)));
    const canReuseExisting =
      Boolean(existingUrl) &&
      existingAccess === storageAccess &&
      existingAvailability !== false &&
      !(currentProvider === "vercel-blob" && existingProvider === "local");
    if (canReuseExisting) {
      stored = {
        provider: existingProvider,
        access: existingAccess,
        url: existingUrl,
        pathname: cleanStr(base.pathname ?? base.storagePath),
        downloadUrl: cleanStr(base.downloadUrl) || undefined,
        contentType: cleanStr(base.mimeType) || file.type,
      };
    } else {
      if (
        storageAccess === "public" &&
        !(await hasPublicStorageCapacity({
          additionalBytes: file.size,
          replacingMediaId: id,
        }))
      ) {
        return {
          ok: false,
          status: 429,
          error: "سقف کل فضای عمومی سامانه تکمیل شده است.",
        };
      }
      stored = await persistMediaFile({
        file,
        buffer,
        year,
        month,
        kind,
        fileName,
        mediaId: id,
        access: storageAccess,
      });
      persistedNewObject = true;
    }
  } catch (error) {
    return mediaInternalFailure(
      "upload-storage",
      error,
      "ذخیره‌سازی فایل انجام نشد. کمی بعد دوباره تلاش کنید.",
    );
  }

  const url = stored.url;
  const reviewOnly = Boolean(ownerId) && !userAuthorization.canAttach;
  const desiredRisk =
    cleanStr(raw.riskLevel) ||
    cleanStr(base.riskLevel) ||
    (ownerType === "none" ? "medium" : "low");
  const requiresApprovalBeforePublic =
    storageAccess === "private" ||
    usage === "evidence" ||
    ["medium", "high", "critical"].includes(desiredRisk);
  const explicitlyApproved =
    cleanStr(raw.reviewStatus) === "approved" ||
    cleanStr(raw.status) === "approved";
  const record: JsonRecord = {
    ...base,
    id,
    title: safeTitle(raw.title, originalName),
    altText: cleanStr(raw.altText),
    caption: cleanStr(raw.caption),
    status:
      cleanStr(raw.status) ||
      (revivedMedia ? "pending_review" : cleanStr(base.status)) ||
      "pending_review",
    reviewStatus:
      cleanStr(raw.reviewStatus) ||
      (revivedMedia ? "pending_review" : cleanStr(base.reviewStatus)) ||
      "pending_review",
    riskLevel: desiredRisk,
    assetType: kind,
    kind,
    usageContext: usage,
    usage,
    ownerType,
    ownerId,
    workspaceId: userAuthorization.workspaceId ?? (cleanStr(base.workspaceId) || null),
    entityType: ownerType,
    entityId: ownerId,
    url,
    publicUrl: storageAccess === "public" ? url : "",
    downloadUrl: stored.downloadUrl,
    storageProvider: stored.provider,
    storageAccess: stored.access,
    storagePath: stored.pathname,
    pathname: stored.pathname,
    uploadSessionId: ctx.uploadSessionId,
    originalName,
    sourceMimeType: prepared.sourceMimeType,
    sourceSize: prepared.sourceSize,
    storedName: fileName,
    mimeType: file.type,
    extension: ext,
    size: file.size,
    sizeLabel: `${Math.ceil(file.size / 1024).toLocaleString("fa-IR")} KB`,
    sha256,
    publicVisibility:
      storageAccess === "private"
        ? "private"
        : reviewOnly || (requiresApprovalBeforePublic && !explicitlyApproved)
          ? "hidden"
          : cleanStr(raw.publicVisibility) ||
            (revivedMedia
              ? ownerId
                ? "public"
                : "hidden"
              : cleanStr(base.publicVisibility)) ||
            (ownerId ? "public" : "hidden"),
    attachmentStatus:
      storageAccess === "private"
        ? "private"
        : reviewOnly
          ? "awaiting_content_edit"
          : "attached",
    pendingAttachmentAt: reviewOnly ? new Date().toISOString() : null,
    attachedAt:
      storageAccess === "private" || reviewOnly
        ? cleanStr(base.attachedAt) || null
        : new Date().toISOString(),
    ownershipStatus:
      cleanStr(raw.ownershipStatus) ||
      cleanStr(base.ownershipStatus) ||
      "owned",
    uploadedByType: ctx.uploadedByType ?? (ctx.actorAdminId ? "admin" : "user"),
    uploadedById: ctx.actorAdminId ?? ctx.userId ?? cleanStr(base.uploadedById),
    uploaderUserId: ctx.userId ?? cleanStr(base.uploaderUserId),
    folder: `${year}/${month}/${kind}`,
    tags: toTags(raw.tags ?? base.tags),
    duplicate: Boolean(existing),
    checksumVerified: true,
    scanStatus: prepared.scanStatus,
    retentionUntil:
      usage === "evidence"
        ? new Date(now.getTime() + 365 * 86_400_000).toISOString()
        : cleanStr(base.retentionUntil) || null,
    ...prepared.metadata,
    updatedAt: fa(now),
    createdAt: cleanStr(base.createdAt) || fa(now),
  };

  try {
    await upsertMediaRecord(record);
    if (
      userAuthorization.canAttach &&
      storageAccess === "public" &&
      cleanStr(record.publicVisibility) === "public"
    ) {
      await attachToEntity(record);
    }
    await audit(ctx, {
      actionType: existing ? "media_reuse_upload" : "media_upload",
      targetId: id,
      before: existing,
      after: record,
      reason:
        storageAccess === "private"
          ? `آپلود رسانه خصوصی ${ownerType}:${ownerId}`
          : reviewOnly
            ? `آپلود رسانه برای بررسی تغییرات ${ownerType}:${ownerId}`
            : ownerId
              ? `آپلود و اتصال رسانه به ${ownerType}:${ownerId}`
              : "آپلود رسانه",
    });
  } catch (error) {
    if (persistedNewObject) await deleteStoredMedia(record);
    if (!existing) {
      await prisma.adminRecord
        .deleteMany({ where: { entity: MEDIA_ENTITY, recordId: id } })
        .catch(() => undefined);
    } else {
      await upsertMediaRecord(base).catch(() => undefined);
    }
    if (error instanceof WorkspaceQuotaExceededError) {
      return { ok: false, status: 409, error: error.message };
    }
    return mediaInternalFailure(
      "upload-record-persist",
      error,
      "ثبت رسانه کامل نشد. جزئیات فنی فقط در لاگ سرور ثبت شده است.",
    );
  }
  return {
    ok: true,
    status: existing && !revivedMedia ? 200 : 201,
    message:
      storageAccess === "private"
        ? "رسانه پس از پردازش امن در فضای خصوصی ذخیره شد."
        : reviewOnly
          ? "رسانه آپلود شد؛ چون محتوا منتشر شده است، اتصال آن فقط پس از تأیید درخواست ویرایش انجام می‌شود."
          : revivedMedia
            ? "فایل قبلی در Storage موجود نبود و دوباره روی فضای ماندگار بارگذاری شد."
            : existing
              ? "این فایل قبلاً آپلود شده بود؛ همان رسانه سالم استفاده شد."
              : "رسانه با موفقیت پردازش و ذخیره شد.",
    data: record,
  };
}

export async function updateMediaAsset(
  id: string,
  body: Record<string, unknown>,
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const before = await getMediaRecord(id);
  if (!before) return { ok: false, status: 404, error: "رسانه پیدا نشد." };
  const now = new Date();
  const kind = normalizeKind(
    body.kind ?? body.assetType ?? before.kind ?? before.assetType,
  );
  const next: JsonRecord = {
    ...before,
    title: safeTitle(body.title ?? before.title, cleanStr(before.title) || id),
    altText: cleanStr(body.altText ?? before.altText),
    caption: cleanStr(body.caption ?? before.caption),
    status: cleanStr(body.status ?? before.status) || "pending_review",
    reviewStatus:
      cleanStr(body.reviewStatus ?? body.status ?? before.reviewStatus) ||
      "pending_review",
    publicVisibility:
      cleanStr(body.publicVisibility ?? before.publicVisibility) || "hidden",
    ownershipStatus:
      cleanStr(body.ownershipStatus ?? before.ownershipStatus) || "owned",
    riskLevel: cleanStr(body.riskLevel ?? before.riskLevel) || "low",
    ownerType: normalizeOwnerType(
      body.entityType ?? body.ownerType ?? before.ownerType,
    ),
    ownerId: cleanStr(body.entityId ?? body.ownerId ?? before.ownerId),
    entityType: normalizeOwnerType(
      body.entityType ?? body.ownerType ?? before.ownerType,
    ),
    entityId: cleanStr(body.entityId ?? body.ownerId ?? before.ownerId),
    usageContext: normalizeUsage(
      body.usage ?? body.usageContext ?? before.usageContext,
      kind,
    ),
    usage: normalizeUsage(
      body.usage ?? body.usageContext ?? before.usage,
      kind,
    ),
    tags: toTags(body.tags ?? before.tags),
    internalNote: cleanStr(body.internalNote ?? before.internalNote),
    updatedAt: fa(now),
  };
  if (cleanStr(before.storageAccess) === "private") {
    next.storageAccess = "private";
    next.publicVisibility = "private";
    next.attachmentStatus = "private";
  }
  try {
    await upsertMediaRecord(next);
  } catch (error) {
    if (error instanceof WorkspaceQuotaExceededError) {
      return { ok: false, status: 409, error: error.message };
    }
    throw error;
  }
  if (
    body.attach === true ||
    body.entityId !== undefined ||
    body.ownerId !== undefined ||
    body.usage !== undefined ||
    body.usageContext !== undefined
  )
    await attachToEntity(next);
  await audit(ctx, {
    actionType: "media_update",
    targetId: id,
    before,
    after: next,
    reason: cleanStr(body.internalNote) || "ویرایش رسانه",
  });
  return { ok: true, message: "رسانه ذخیره شد.", data: next };
}

export async function deleteMediaAsset(
  id: string,
  body: Record<string, unknown> = {},
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const before = await getMediaRecord(id);
  if (!before) return { ok: false, status: 404, error: "رسانه پیدا نشد." };
  const mode = cleanStr(body.mode) === "hard" ? "hard" : "soft";
  const reason = cleanStr(body.reason ?? body.internalNote) || "حذف رسانه";
  const mediaUrl = cleanStr(before.url ?? before.publicUrl);
  const references = mediaUrl ? await findMediaReferences(mediaUrl) : [];
  if (references.length && body.forceDetach !== true) {
    const targets = Array.from(
      new Set(
        references.map((item) => `${item.entity}:${item.slug ?? item.id}`),
      ),
    )
      .slice(0, 5)
      .join("، ");
    return {
      ok: false,
      status: 409,
      error: `این رسانه هنوز در ${references.length.toLocaleString("fa-IR")} محل استفاده می‌شود (${targets}). ابتدا تصویر جایگزین ثبت کن یا حذف همراه با جداسازی ارجاع‌ها را انتخاب کن.`,
    };
  }
  if (references.length) await detachMediaReferences(mediaUrl);
  if (mode === "hard") {
    await deleteStoredMedia(before);
    await prisma.adminRecord
      .delete({
        where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } },
      })
      .catch(() => null);
    await prisma.mediaAsset.deleteMany({ where: { id } }).catch(() => null);
    await audit(ctx, {
      actionType: "media_hard_delete",
      targetId: id,
      before,
      after: { deleted: true },
      reason,
    });
    return {
      ok: true,
      message: "رسانه حذف دائمی شد.",
      data: { ...before, deleted: true },
    };
  }
  const next = {
    ...before,
    status: "removed",
    reviewStatus: "removed",
    publicVisibility: "hidden",
    deletedAt: new Date().toISOString(),
    retentionUntil: new Date(Date.now() + 30 * 86_400_000).toISOString(),
    deleteReason: reason,
    updatedAt: fa(new Date()),
  };
  await upsertMediaRecord(next);
  await audit(ctx, {
    actionType: "media_soft_delete",
    targetId: id,
    before,
    after: next,
    reason,
  });
  return { ok: true, message: "رسانه به حالت حذف‌شده رفت.", data: next };
}

export async function cleanupOrphanMediaAssets(options: {
  olderThanHours?: number;
  limit?: number;
  deadlineAt?: number;
} = {}) {
  const cutoff = new Date(
    Date.now() - Math.max(1, options.olderThanHours ?? 24) * 60 * 60 * 1000,
  );
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 500);
  const rows = await prisma.$queryRaw<Array<{ id: string; recordId: string; data: Prisma.JsonValue }>>(Prisma.sql`
    SELECT media.id, media."recordId", media.data
    FROM admin_records media
    WHERE media.entity = ${MEDIA_ENTITY}
      AND media."createdAt" < ${cutoff}
      AND COALESCE(media.data->>'uploadedByType', '') = 'user'
      AND COALESCE(media.data->>'attachmentStatus', '') <> 'attached'
      AND COALESCE(media.data->>'storageAccess', 'public') <> 'private'
      AND COALESCE(media.status, '') <> 'removed'
      AND COALESCE(media.data->>'url', media.data->>'publicUrl', '') <> ''
      AND NOT EXISTS (
        SELECT 1
        FROM admin_records edit_request
        WHERE edit_request.entity = 'productEditRequests'
          AND COALESCE(edit_request.status, '') IN ('submitted', 'in_review')
          AND jsonb_path_exists(
            COALESCE(edit_request.data, '{}'::jsonb),
            '$.** ? (@ == $mediaUrl)'::jsonpath,
            jsonb_build_object(
              'mediaUrl',
              to_jsonb(COALESCE(media.data->>'url', media.data->>'publicUrl', ''))
            )
          )
      )
    ORDER BY media."createdAt" ASC
    LIMIT ${limit}
  `);
  let deleted = 0;
  let retained = 0;
  let stoppedByDeadline = false;
  for (const row of rows) {
    if (options.deadlineAt && Date.now() >= options.deadlineAt) {
      stoppedByDeadline = true;
      break;
    }
    const data = (row.data ?? {}) as JsonRecord;
    const uploadedByType = cleanStr(data.uploadedByType);
    const url = cleanStr(data.url ?? data.publicUrl);
    const candidate = uploadedByType === "user" && Boolean(url);
    if (!candidate) {
      retained += 1;
      continue;
    }
    const references = await findMediaReferences(url);
    if (references.length) {
      if (cleanStr(data.attachmentStatus) !== "attached" || cleanStr(data.publicVisibility) === "hidden") {
        await prisma.adminRecord.update({
          where: { id: row.id },
          data: {
            data: {
              ...data,
              attachmentStatus: "attached",
              pendingAttachmentAt: null,
              attachedAt: cleanStr(data.attachedAt) || new Date().toISOString(),
              publicVisibility: "public",
              updatedAt: fa(new Date()),
            } as Prisma.InputJsonValue,
          },
        });
      }
      retained += 1;
      continue;
    }
    await deleteStoredMedia(data);
    await prisma.adminRecord.delete({ where: { id: row.id } });
    await prisma.mediaAsset
      .deleteMany({ where: { id: row.recordId } })
      .catch(() => undefined);
    deleted += 1;
  }
  return { checked: deleted + retained, deleted, retained, stoppedByDeadline };
}

export async function deleteMediaAssetByUrl(
  urlRaw: string,
  body: Record<string, unknown> = {},
  ctx: MediaUploadContext = {},
): Promise<MediaResult<JsonRecord>> {
  const url = cleanStr(urlRaw || body.url || body.publicUrl);
  if (!url)
    return { ok: false, status: 400, error: "آدرس رسانه ارسال نشده است." };

  const reason =
    cleanStr(body.reason ?? body.internalNote) || "حذف رسانه از فرم ادمین";
  const match = await findMediaRecordByUrl(url);
  if (match) {
    return deleteMediaAsset(match.id, { ...body, mode: "hard", reason }, ctx);
  }

  const supabasePath = supabaseStoragePathFromPublicUrl(url);
  if (supabasePath) {
    const references = await findMediaReferences(url);
    if (references.length && body.forceDetach !== true) {
      return {
        ok: false,
        status: 409,
        error: "این فایل هنوز توسط محصول یا محتوای عمومی استفاده می‌شود و حذف آن مجاز نیست.",
      };
    }
    if (references.length) await detachMediaReferences(url);
    try {
      await deleteSupabaseStorageObject("public", supabasePath);
      await audit(ctx, {
        actionType: "media_supabase_storage_delete_without_record",
        targetId: url.slice(0, 160),
        before: { url },
        after: { deleted: true },
        reason,
      });
      return {
        ok: true,
        message: "فایل Supabase Storage حذف شد؛ رکوردی در کتابخانه رسانه پیدا نشد.",
        data: { url, deleted: true, recordFound: false },
      };
    } catch (error) {
      return {
        ok: false,
        status: 503,
        error: error instanceof Error ? error.message : "حذف فایل Supabase Storage ناموفق بود.",
      };
    }
  }

  if (isVercelBlobUrl(url)) {
    const references = await findMediaReferences(url);
    if (references.length && body.forceDetach !== true)
      return {
        ok: false,
        status: 409,
        error:
          "این فایل هنوز توسط محصول یا محتوای عمومی استفاده می‌شود و حذف آن مجاز نیست.",
      };
    if (references.length) await detachMediaReferences(url);
    try {
      await del(url, { ...requirePublicBlobCommandOptions() });
      await audit(ctx, {
        actionType: "media_blob_delete_without_record",
        targetId: url.slice(0, 160),
        before: { url },
        after: { deleted: true },
        reason,
      });
      return {
        ok: true,
        message: "فایل Blob حذف شد؛ رکوردی در کتابخانه رسانه پیدا نشد.",
        data: { url, deleted: true, recordFound: false },
      };
    } catch (error) {
      return mediaInternalFailure(
        "blob-delete",
        error,
        "حذف فایل از فضای ذخیره‌سازی انجام نشد. کمی بعد دوباره تلاش کنید.",
      );
    }
  }

  const full = localPathFromUrl(url);
  if (full) {
    const references = await findMediaReferences(url);
    if (references.length && body.forceDetach !== true)
      return {
        ok: false,
        status: 409,
        error:
          "این فایل محلی هنوز در محتوا استفاده می‌شود و باید ابتدا از موجودیت جدا شود.",
      };
    if (references.length) await detachMediaReferences(url);
    try {
      await unlink(full);
    } catch {}
    await audit(ctx, {
      actionType: "media_local_delete_without_record",
      targetId: url.slice(0, 160),
      before: { url },
      after: { deleted: true },
      reason,
    });
    return {
      ok: true,
      message: "فایل محلی حذف شد؛ رکوردی در کتابخانه رسانه پیدا نشد.",
      data: { url, deleted: true, recordFound: false },
    };
  }

  return {
    ok: true,
    message: "این آدرس جزو فایل‌های مدیریت‌شده نبود؛ فقط از فرم حذف شد.",
    data: { url, deleted: false, recordFound: false, external: true },
  };
}
