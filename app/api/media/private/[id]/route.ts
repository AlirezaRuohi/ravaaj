import { readFile } from "fs/promises";
import path from "path";
import { get } from "@vercel/blob";
import { getManagedMediaById } from "@/lib/admin/media-management";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { requirePrivateBlobCommandOptions } from "@/lib/media/blob-config";
import { decidePrivateMediaAccess } from "@/lib/media/private-access-policy";
import { getSupabaseStorageObject } from "@/lib/media/supabase-storage";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function safeLocalPath(storagePath: string) {
  const root = path.join(process.cwd(), ".data", "media-private");
  const normalized = storagePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) return null;
  const full = path.join(root, normalized);
  return full.startsWith(root) ? full : null;
}

function responseHeaders(
  record: Record<string, unknown>,
  size?: number,
  download = false,
) {
  const headers = new Headers({
    "Content-Type": text(record.mimeType) || "application/octet-stream",
    "Cache-Control": "private, no-store, max-age=0",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${text(record.storedName).replace(/["\\]/g, "-") || "media"}"`,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Cross-Origin-Resource-Policy": "same-origin",
  });
  if (size !== undefined) headers.set("Content-Length", String(size));
  return headers;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const [userId, admin, record] = await Promise.all([
    getSessionUserId(),
    getAdminSession(),
    getManagedMediaById(decodeURIComponent(id)),
  ]);
  if (!record || text(record.storageAccess) !== "private") {
    return new Response("Not found", { status: 404 });
  }
  if (text(record.status) === "removed") {
    return new Response("Not found", { status: 404 });
  }

  const uploader = text(record.uploaderUserId ?? record.uploadedById);
  const ownerType = text(record.ownerType ?? record.entityType);
  const ownerId = text(record.ownerId ?? record.entityId);
  const stringList = (value: unknown) =>
    Array.isArray(value)
      ? value.filter((item): item is string => typeof item === "string")
      : [];
  let entityOwnerUserId: string | null = null;
  let entityOwnerWorkspaceId: string | null = null;
  if (ownerType === "product") {
    const product = await prisma.product.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { creatorId: true, ownerWorkspaceId: true },
    });
    entityOwnerUserId = product?.creatorId ?? null;
    entityOwnerWorkspaceId = product?.ownerWorkspaceId ?? null;
  } else if (ownerType === "campaign") {
    const campaign = await prisma.campaign.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { creatorId: true, ownerWorkspaceId: true },
    });
    entityOwnerUserId = campaign?.creatorId ?? null;
    entityOwnerWorkspaceId = campaign?.ownerWorkspaceId ?? null;
  } else if (ownerType === "need" || ownerType === "idea") {
    const need = await prisma.need.findFirst({
      where: { OR: [{ id: ownerId }, { slug: ownerId }] },
      select: { authorUserId: true, ownerWorkspaceId: true },
    });
    entityOwnerUserId = need?.authorUserId ?? null;
    entityOwnerWorkspaceId = need?.ownerWorkspaceId ?? null;
  } else if (ownerType === "creator") {
    const creator = await prisma.creator.findFirst({
      where: { OR: [{ id: ownerId }, { userId: ownerId }] },
      select: { userId: true, workspaceId: true },
    });
    entityOwnerUserId = creator?.userId ?? null;
    entityOwnerWorkspaceId = creator?.workspaceId ?? null;
  }
  const canManageEntityOwner = Boolean(userId) && await userCanManageOwnedEntity({
    userId: userId!,
    ownerWorkspaceId: entityOwnerWorkspaceId,
    legacyOwnerUserId: entityOwnerUserId,
  });
  const explicitManagers = stringList(record.managerUserIds ?? record.allowedManagerUserIds);
  if (canManageEntityOwner && userId && !explicitManagers.includes(userId)) explicitManagers.push(userId);

  const decision = decidePrivateMediaAccess({
    userId,
    admin,
    uploaderUserId: uploader,
    ownerType,
    ownerId,
    usage: text(record.usageContext ?? record.usage),
    entityOwnerUserId,
    managerUserIds: explicitManagers,
    reviewerUserIds: stringList(record.reviewerUserIds ?? record.allowedReviewerUserIds),
    supportUserIds: stringList(record.supportUserIds ?? record.allowedSupportUserIds),
  });
  if (!decision.allowed) return new Response("Forbidden", { status: 403 });

  const pathname = text(record.pathname ?? record.storagePath);
  if (!pathname) return new Response("Not found", { status: 404 });
  const download = new URL(request.url).searchParams.get("download") === "1";
  await writeAdminAudit(
    {
      actorAdminId: admin?.adminId,
      actorEmail: admin?.email ?? (userId ? `user:${userId}` : "unknown"),
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
    {
      actionType: download ? "private_media_download" : "private_media_view",
      targetEntity: "mediaAssets",
      targetId: text(record.id) || decodeURIComponent(id),
      after: {
        accessReason: decision.reason,
        ownerType,
        ownerId,
        storagePath: pathname,
      },
      reason: "دسترسی کنترل‌شده به رسانه خصوصی",
    },
  );

  if (text(record.storageProvider) === "local") {
    const full = safeLocalPath(pathname);
    if (!full) return new Response("Not found", { status: 404 });
    try {
      const body = await readFile(full);
      return new Response(Uint8Array.from(body), {
        status: 200,
        headers: responseHeaders(record, body.length, download),
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  }

  if (text(record.storageProvider) === "supabase-storage") {
    const stored = await getSupabaseStorageObject("private", pathname);
    if (!stored?.body) return new Response("Not found", { status: 404 });
    const sizeValue = Number(stored.headers.get("content-length"));
    const size = Number.isSafeInteger(sizeValue) && sizeValue >= 0 ? sizeValue : undefined;
    return new Response(stored.body, {
      status: 200,
      headers: responseHeaders(record, size, download),
    });
  }

  const blob = await get(pathname, {
    access: "private",
    ...requirePrivateBlobCommandOptions(),
    useCache: false,
    abortSignal: AbortSignal.timeout(30_000),
  });
  if (!blob || blob.statusCode !== 200) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(blob.stream, {
    status: 200,
    headers: responseHeaders(record, blob.blob.size, download),
  });
}
