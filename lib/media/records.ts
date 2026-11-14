// Database metadata only. Keep filesystem, Blob writes and image processing out
// of this module: public page reads and media ownership checks import it too.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { cleanStr, fa, normalizeKind, normalizeUsage, normalizeOwnerType, type MediaOwnerType, type MediaUsage } from "./record-format";

type JsonRecord = Record<string, unknown>;
const MEDIA_ENTITY = "mediaAssets";

export async function getManagedMediaById(idRaw: string): Promise<JsonRecord | null> {
  const id = cleanStr(idRaw);
  if (!id) return null;
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: MEDIA_ENTITY, recordId: id } },
  });
  return (row?.data as JsonRecord | undefined) ?? null;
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

