import crypto from "crypto";
import { mkdir, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type MediaKind = "image" | "video" | "document";
export type MediaUsage = "cover" | "gallery" | "video" | "document" | "evidence" | "avatar" | "other";
export type MediaOwnerType = "product" | "need" | "idea" | "campaign" | "user" | "creator" | "admin" | "none";

export type MediaUploadContext = {
  actorEmail?: string;
  actorAdminId?: string;
  userId?: string;
  uploadedByType?: "admin" | "user";
};

type MediaResult<T> =
  | { ok: true; status?: number; message?: string; data: T }
  | { ok: false; status: number; error: string };

type JsonRecord = Record<string, unknown>;

const MEDIA_ENTITY = "mediaAssets";
const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads", "media");
const PUBLIC_ROOT = "/uploads/media";

const LIMITS: Record<MediaKind, { max: number; mimes: string[]; extensions: string[]; label: string }> = {
  image: {
    max: 6 * 1024 * 1024,
    mimes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
    extensions: ["png", "jpg", "jpeg", "webp", "gif"],
    label: "تصویر PNG/JPG/WEBP/GIF تا ۶ مگابایت",
  },
  video: {
    max: 80 * 1024 * 1024,
    mimes: ["video/mp4", "video/webm"],
    extensions: ["mp4", "webm"],
    label: "ویدیو MP4/WEBM تا ۸۰ مگابایت",
  },
  document: {
    max: 12 * 1024 * 1024,
    mimes: ["application/pdf"],
    extensions: ["pdf"],
    label: "PDF تا ۱۲ مگابایت",
  },
};

const DANGEROUS_EXTENSIONS = new Set([
  "svg", "html", "htm", "js", "mjs", "cjs", "ts", "tsx", "jsx", "php", "asp", "aspx", "jsp", "exe", "dll", "bat", "cmd", "sh", "ps1", "jar",
]);

function cleanStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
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
  if (["cover", "gallery", "video", "document", "evidence", "avatar", "other"].includes(usage)) return usage as MediaUsage;
  if (kind === "video") return "video";
  if (kind === "document") return "document";
  return "gallery";
}

function normalizeOwnerType(value: unknown): MediaOwnerType {
  const raw = cleanStr(value).toLowerCase();
  const aliases: Record<string, MediaOwnerType> = {
    products: "product", product: "product",
    needs: "need", need: "need",
    ideas: "idea", idea: "idea",
    campaigns: "campaign", campaign: "campaign", hamrahi: "campaign",
    users: "user", user: "user",
    creators: "creator", creator: "creator",
    admin: "admin", none: "none", "": "none",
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

function bytesStart(buffer: Buffer, hex: string): boolean {
  return buffer.subarray(0, hex.length / 2).toString("hex") === hex.toLowerCase();
}

function hasMagic(buffer: Buffer, mime: string): boolean {
  if (mime === "image/png") return bytesStart(buffer, "89504e470d0a1a0a");
  if (mime === "image/jpeg") return bytesStart(buffer, "ffd8ff");
  if (mime === "image/webp") return buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (mime === "image/gif") return ["GIF87a", "GIF89a"].includes(buffer.subarray(0, 6).toString("ascii"));
  if (mime === "video/mp4") return buffer.subarray(4, 8).toString("ascii") === "ftyp";
  if (mime === "video/webm") return bytesStart(buffer, "1a45dfa3");
  if (mime === "application/pdf") return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  return false;
}

function safeTitle(value: unknown, fallback: string): string {
  const title = cleanStr(value);
  return title ? title.slice(0, 160) : fallback.slice(0, 160);
}

function toTags(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean).slice(0, 12);
  return cleanStr(value).split(/[،,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 12);
}

function publicUrlFor(parts: { year: string; month: string; kind: MediaKind; fileName: string }) {
  return `${PUBLIC_ROOT}/${parts.year}/${parts.month}/${parts.kind}/${parts.fileName}`;
}

async function audit(ctx: MediaUploadContext, args: { actionType: string; targetId: string; before?: unknown; after?: unknown; reason?: string }) {
  await prisma.adminAuditLog.create({
    data: {
      actorAdminId: ctx.actorAdminId,
      actorEmail: ctx.actorEmail ?? (ctx.userId ? `user:${ctx.userId}` : "system"),
      actionType: args.actionType,
      targetEntity: MEDIA_ENTITY,
      targetId: args.targetId,
      beforeValue: (args.before ?? null) as Prisma.InputJsonValue,
      afterValue: (args.after ?? null) as Prisma.InputJsonValue,
      reason: args.reason,
      hash: crypto.randomBytes(16).toString("hex"),
    },
  });
}

async function getMediaRecord(id: string): Promise<JsonRecord | null> {
  const row = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } } });
  return row?.data as JsonRecord | null;
}

async function upsertMediaRecord(record: JsonRecord) {
  const id = cleanStr(record.id);
  await prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } },
    create: { entity: MEDIA_ENTITY, recordId: id, data: record as Prisma.InputJsonValue, status: cleanStr(record.status), riskLevel: cleanStr(record.riskLevel) || "low" },
    update: { data: record as Prisma.InputJsonValue, status: cleanStr(record.status), riskLevel: cleanStr(record.riskLevel) || "low" },
  });
  return record;
}

async function imageMeta(buffer: Buffer, kind: MediaKind) {
  if (kind !== "image") return {};
  try {
    // Keep sharp lazy/optional so Vercel build does not fail while collecting
    // /api/admin/[[...route]] page data when native libvips is unavailable.
    const sharp = (await import("sharp")).default;
    const meta = await sharp(buffer, { limitInputPixels: 48_000_000 }).metadata();
    return { width: meta.width ?? null, height: meta.height ?? null, format: meta.format ?? null };
  } catch (error) {
    console.warn("Media upload: sharp metadata extraction skipped:", error instanceof Error ? error.message : error);
    return {};
  }
}

function isLocalUploadUrl(url: string): boolean {
  return url.startsWith(`${PUBLIC_ROOT}/`) && !url.includes("..") && !url.includes("\\");
}

function localPathFromUrl(url: string): string | null {
  if (!isLocalUploadUrl(url)) return null;
  const relative = decodeURIComponent(url.slice(PUBLIC_ROOT.length + 1));
  const full = path.join(UPLOAD_ROOT, relative);
  if (!full.startsWith(UPLOAD_ROOT)) return null;
  return full;
}

function appendGallery(current: unknown, item: JsonRecord) {
  const gallery = Array.isArray(current) ? current.filter((x): x is JsonRecord => Boolean(x && typeof x === "object")) : [];
  if (!gallery.some((x) => cleanStr(x.src) === cleanStr(item.src))) gallery.push(item);
  return gallery;
}

async function attachToEntity(record: JsonRecord) {
  const ownerType = normalizeOwnerType(record.ownerType ?? record.entityType);
  const ownerId = cleanStr(record.ownerId ?? record.entityId);
  const usage = normalizeUsage(record.usageContext ?? record.usage, normalizeKind(record.assetType ?? record.kind));
  const url = cleanStr(record.url);
  if (!url || !ownerId || ownerType === "none" || ownerType === "admin" || ownerType === "user" || ownerType === "creator") return;

  const galleryItem = { src: url, alt: cleanStr(record.altText) || cleanStr(record.title), title: cleanStr(record.title), type: normalizeKind(record.assetType ?? record.kind) };

  if (ownerType === "product") {
    const product = await prisma.product.findFirst({ where: { OR: [{ id: ownerId }, { slug: ownerId }] } });
    if (!product) return;
    const nextGallery = appendGallery(product.gallery, galleryItem);
    await prisma.product.update({
      where: { id: product.id },
      data: {
        coverImage: usage === "cover" ? url : product.coverImage,
        videoUrl: usage === "video" ? url : product.videoUrl,
        gallery: nextGallery as Prisma.InputJsonValue,
        metadata: { ...((product.metadata ?? {}) as JsonRecord), gallery: nextGallery, coverImage: usage === "cover" ? url : product.coverImage, videoUrl: usage === "video" ? url : product.videoUrl } as Prisma.InputJsonValue,
      },
    });
    return;
  }

  if (ownerType === "need" || ownerType === "idea") {
    const need = await prisma.need.findFirst({ where: { OR: [{ id: ownerId }, { slug: ownerId }] } });
    if (!need) return;
    const meta = ((need.metadata ?? {}) as JsonRecord) ?? {};
    const nextGallery = appendGallery(meta.gallery, galleryItem);
    const nextMeta: JsonRecord = { ...meta, gallery: nextGallery };
    if (usage === "cover") Object.assign(nextMeta, { image: url, cover: url, coverImage: url });
    if (usage === "video") nextMeta.videoUrl = url;
    await prisma.need.update({ where: { id: need.id }, data: { metadata: nextMeta as Prisma.InputJsonValue } });
    return;
  }

  if (ownerType === "campaign") {
    const campaign = await prisma.campaign.findFirst({ where: { OR: [{ id: ownerId }, { slug: ownerId }] } });
    if (!campaign) return;
    const meta = ((campaign.metadata ?? {}) as JsonRecord) ?? {};
    const nextGallery = appendGallery(meta.gallery, galleryItem);
    const nextMeta: JsonRecord = { ...meta, gallery: nextGallery };
    if (usage === "cover") Object.assign(nextMeta, { image: url, cover: url, coverImage: url });
    if (usage === "video") nextMeta.videoUrl = url;
    await prisma.campaign.update({ where: { id: campaign.id }, data: { metadata: nextMeta as Prisma.InputJsonValue } });
  }
}

export async function saveMediaUpload(file: File, raw: Record<string, unknown> = {}, ctx: MediaUploadContext = {}): Promise<MediaResult<JsonRecord>> {
  const kind = normalizeKind(raw.kind);
  const usage = normalizeUsage(raw.usage ?? raw.usageContext, kind);
  const ownerType = normalizeOwnerType(raw.entityType ?? raw.ownerType);
  const ownerId = cleanStr(raw.entityId ?? raw.ownerId);
  const limit = LIMITS[kind];
  const originalName = cleanStr(file.name) || "upload";
  const originalExt = originalExtension(originalName);

  if (DANGEROUS_EXTENSIONS.has(originalExt)) return { ok: false, status: 400, error: "این نوع فایل به دلایل امنیتی مجاز نیست." };
  if (!limit.mimes.includes(file.type)) return { ok: false, status: 400, error: `فرمت مجاز نیست. مجاز: ${limit.label}` };
  if (file.size <= 0) return { ok: false, status: 400, error: "فایل خالی است." };
  if (file.size > limit.max) return { ok: false, status: 400, error: `حجم فایل زیاد است. حداکثر: ${limit.label}` };

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!hasMagic(buffer, file.type)) return { ok: false, status: 400, error: "امضای داخلی فایل با فرمت اعلام‌شده سازگار نیست." };

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const ext = extensionForMime(file.type);
  const fileName = `${sha256.slice(0, 18)}.${ext}`;
  const dir = path.join(UPLOAD_ROOT, year, month, kind);
  const fullPath = path.join(dir, fileName);
  await mkdir(dir, { recursive: true });
  try {
    await stat(fullPath);
  } catch {
    await writeFile(fullPath, buffer, { flag: "wx" });
  }

  const dimensions = await imageMeta(buffer, kind);
  const id = `MED-${sha256.slice(0, 10).toUpperCase()}`;
  const url = publicUrlFor({ year, month, kind, fileName });
  const existing = await getMediaRecord(id);
  const base: JsonRecord = existing ?? {};
  const record: JsonRecord = {
    ...base,
    id,
    title: safeTitle(raw.title, originalName),
    altText: cleanStr(raw.altText),
    caption: cleanStr(raw.caption),
    status: cleanStr(raw.status) || cleanStr(base.status) || "pending_review",
    reviewStatus: cleanStr(raw.reviewStatus) || cleanStr(base.reviewStatus) || "pending_review",
    riskLevel: cleanStr(raw.riskLevel) || cleanStr(base.riskLevel) || (ownerType === "none" ? "medium" : "low"),
    assetType: kind,
    kind,
    usageContext: usage,
    usage,
    ownerType,
    ownerId,
    entityType: ownerType,
    entityId: ownerId,
    url,
    publicUrl: url,
    originalName,
    storedName: fileName,
    mimeType: file.type,
    extension: ext,
    size: file.size,
    sizeLabel: `${Math.ceil(file.size / 1024).toLocaleString("fa-IR")} KB`,
    sha256,
    publicVisibility: cleanStr(raw.publicVisibility) || cleanStr(base.publicVisibility) || (ownerId ? "public" : "hidden"),
    ownershipStatus: cleanStr(raw.ownershipStatus) || cleanStr(base.ownershipStatus) || "owned",
    uploadedByType: ctx.uploadedByType ?? (ctx.actorAdminId ? "admin" : "user"),
    uploadedById: ctx.actorAdminId ?? ctx.userId ?? cleanStr(base.uploadedById),
    uploaderUserId: ctx.userId ?? cleanStr(base.uploaderUserId),
    folder: `${year}/${month}/${kind}`,
    tags: toTags(raw.tags ?? base.tags),
    duplicate: Boolean(existing),
    checksumVerified: true,
    scanStatus: "validated_magic_signature",
    ...dimensions,
    updatedAt: fa(now),
    createdAt: cleanStr(base.createdAt) || fa(now),
  };

  await upsertMediaRecord(record);
  await attachToEntity(record);
  await audit(ctx, { actionType: existing ? "media_reuse_upload" : "media_upload", targetId: id, before: existing, after: record, reason: ownerId ? `آپلود و اتصال رسانه به ${ownerType}:${ownerId}` : "آپلود رسانه" });
  return { ok: true, status: existing ? 200 : 201, message: existing ? "این فایل قبلاً آپلود شده بود؛ همان رسانه استفاده شد." : "رسانه با موفقیت آپلود شد.", data: record };
}

export async function updateMediaAsset(id: string, body: Record<string, unknown>, ctx: MediaUploadContext = {}): Promise<MediaResult<JsonRecord>> {
  const before = await getMediaRecord(id);
  if (!before) return { ok: false, status: 404, error: "رسانه پیدا نشد." };
  const now = new Date();
  const kind = normalizeKind(body.kind ?? body.assetType ?? before.kind ?? before.assetType);
  const next: JsonRecord = {
    ...before,
    title: safeTitle(body.title ?? before.title, cleanStr(before.title) || id),
    altText: cleanStr(body.altText ?? before.altText),
    caption: cleanStr(body.caption ?? before.caption),
    status: cleanStr(body.status ?? before.status) || "pending_review",
    reviewStatus: cleanStr(body.reviewStatus ?? body.status ?? before.reviewStatus) || "pending_review",
    publicVisibility: cleanStr(body.publicVisibility ?? before.publicVisibility) || "hidden",
    ownershipStatus: cleanStr(body.ownershipStatus ?? before.ownershipStatus) || "owned",
    riskLevel: cleanStr(body.riskLevel ?? before.riskLevel) || "low",
    ownerType: normalizeOwnerType(body.entityType ?? body.ownerType ?? before.ownerType),
    ownerId: cleanStr(body.entityId ?? body.ownerId ?? before.ownerId),
    entityType: normalizeOwnerType(body.entityType ?? body.ownerType ?? before.ownerType),
    entityId: cleanStr(body.entityId ?? body.ownerId ?? before.ownerId),
    usageContext: normalizeUsage(body.usage ?? body.usageContext ?? before.usageContext, kind),
    usage: normalizeUsage(body.usage ?? body.usageContext ?? before.usage, kind),
    tags: toTags(body.tags ?? before.tags),
    internalNote: cleanStr(body.internalNote ?? before.internalNote),
    updatedAt: fa(now),
  };
  await upsertMediaRecord(next);
  if (body.attach === true || body.entityId !== undefined || body.ownerId !== undefined || body.usage !== undefined || body.usageContext !== undefined) await attachToEntity(next);
  await audit(ctx, { actionType: "media_update", targetId: id, before, after: next, reason: cleanStr(body.internalNote) || "ویرایش رسانه" });
  return { ok: true, message: "رسانه ذخیره شد.", data: next };
}

export async function deleteMediaAsset(id: string, body: Record<string, unknown> = {}, ctx: MediaUploadContext = {}): Promise<MediaResult<JsonRecord>> {
  const before = await getMediaRecord(id);
  if (!before) return { ok: false, status: 404, error: "رسانه پیدا نشد." };
  const mode = cleanStr(body.mode) === "hard" ? "hard" : "soft";
  const reason = cleanStr(body.reason ?? body.internalNote) || "حذف رسانه";
  if (mode === "hard") {
    const url = cleanStr(before.url);
    const full = localPathFromUrl(url);
    if (full) {
      try { await unlink(full); } catch {}
    }
    await prisma.adminRecord.delete({ where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } } }).catch(() => null);
    await audit(ctx, { actionType: "media_hard_delete", targetId: id, before, after: { deleted: true }, reason });
    return { ok: true, message: "رسانه حذف دائمی شد.", data: { ...before, deleted: true } };
  }
  const next = { ...before, status: "removed", reviewStatus: "removed", publicVisibility: "hidden", deletedAt: fa(new Date()), deleteReason: reason, updatedAt: fa(new Date()) };
  await upsertMediaRecord(next);
  await audit(ctx, { actionType: "media_soft_delete", targetId: id, before, after: next, reason });
  return { ok: true, message: "رسانه به حالت حذف‌شده رفت.", data: next };
}
