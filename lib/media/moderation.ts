import { getManagedMediaById } from "./records";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  updateMediaAsset,
  type MediaUploadContext,
} from "@/lib/admin/media-management";

export type MediaModerationAction =
  | "approve"
  | "reject"
  | "quarantine"
  | "soft_delete";

export function mediaModerationTransition(input: {
  action: MediaModerationAction;
  storageAccess: string;
  reason?: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  if (input.action === "approve") {
    return {
      status: "approved",
      reviewStatus: "approved",
      publicVisibility:
        input.storageAccess === "private" ? "private" : "public",
      rejectionReason: "",
      reviewedAt: now.toISOString(),
      quarantinedAt: null,
    };
  }
  if (input.action === "reject") {
    if (!input.reason?.trim()) throw new Error("rejection_reason_required");
    return {
      status: "rejected",
      reviewStatus: "rejected",
      publicVisibility: "hidden",
      rejectionReason: input.reason.trim().slice(0, 1000),
      reviewedAt: now.toISOString(),
      quarantinedAt: null,
    };
  }
  if (input.action === "quarantine") {
    return {
      status: "pending_review",
      reviewStatus: "pending_review",
      publicVisibility: "hidden",
      riskLevel: "high",
      rejectionReason: input.reason?.trim().slice(0, 1000) || "",
      quarantinedAt: now.toISOString(),
    };
  }
  return {
    status: "removed",
    reviewStatus: "removed",
    publicVisibility: "hidden",
    deletedAt: now.toISOString(),
    retentionUntil: new Date(now.getTime() + 30 * 86_400_000).toISOString(),
    rejectionReason: input.reason?.trim().slice(0, 1000) || "",
  };
}

export async function moderateMediaAsset(input: {
  id: string;
  action: MediaModerationAction;
  reason?: string;
  context: MediaUploadContext;
}) {
  const current = await getManagedMediaById(input.id);
  if (!current) {
    return { ok: false as const, status: 404, error: "رسانه پیدا نشد." };
  }
  if (input.action === "soft_delete") {
    const { stageDeletion } = await import("@/lib/admin/deletion-archive");
    return stageDeletion("media", input.id, {
      actorAdminId: input.context.actorAdminId ?? "",
      actorEmail: input.context.actorEmail ?? "",
      ipAddress: input.context.ipAddress,
      userAgent: input.context.userAgent,
    }, input.reason?.trim() || "حذف رسانه از صف مدیریت");
  }
  let transition: ReturnType<typeof mediaModerationTransition>;
  try {
    transition = mediaModerationTransition({
      action: input.action,
      storageAccess: String(current.storageAccess ?? ""),
      reason: input.reason,
    });
  } catch {
    return { ok: false as const, status: 400, error: "برای رد رسانه، دلیل لازم است." };
  }
  return updateMediaAsset(
    input.id,
    {
      ...transition,
      attach: input.action === "approve",
      internalNote:
        input.reason?.trim() || `اقدام Moderation: ${input.action}`,
    },
    input.context,
  );
}

export async function reportMediaAsset(input: {
  mediaId: string;
  userId: string;
  reason: string;
  note?: string;
  context: MediaUploadContext;
}) {
  const media = await prisma.mediaAsset.findUnique({
    where: { id: input.mediaId },
  });
  if (!media || media.deletedAt) {
    return { ok: false as const, status: 404, error: "رسانه پیدا نشد." };
  }
  const recordId = `${input.mediaId}:${input.userId}`;
  const now = new Date();
  const existingReport = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "mediaReports", recordId } },
    select: { id: true },
  });
  if (existingReport) {
    return { ok: true as const, status: 200, duplicate: true };
  }
  try {
    await prisma.adminRecord.create({
      data: {
      entity: "mediaReports",
      recordId,
      status: "pending",
      riskLevel: "medium",
      data: {
        id: recordId,
        mediaId: input.mediaId,
        reporterUserId: input.userId,
        reason: input.reason,
        note: input.note ?? "",
        status: "pending",
        createdAt: now.toISOString(),
      } as Prisma.InputJsonValue,
    },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: true as const, status: 200, duplicate: true };
    }
    throw error;
  }
  const updated = await prisma.mediaAsset.update({
    where: { id: input.mediaId },
    data: {
      reportCount: { increment: 1 },
      ...(media.reportCount + 1 >= 3
        ? {
            status: "pending_review",
            reviewStatus: "pending_review",
            publicVisibility: "hidden",
            riskLevel: "high",
          }
        : {}),
    },
  });
  await updateMediaAsset(
    input.mediaId,
    {
      reportCount: updated.reportCount,
      ...(updated.reportCount >= 3
        ? {
            status: "pending_review",
            reviewStatus: "pending_review",
            publicVisibility: "hidden",
            riskLevel: "high",
            quarantinedAt: now.toISOString(),
          }
        : {}),
      internalNote: "گزارش کاربر برای رسانه",
    },
    input.context,
  );
  return { ok: true as const, status: 201, duplicate: false };
}

