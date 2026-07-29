import type { AdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";

export type PrivateMediaAccessReason =
  | "admin"
  | "uploader"
  | "direct-owner"
  | "entity-owner"
  | "explicit-manager"
  | "assigned-reviewer"
  | "assigned-support"
  | "denied";

export function decidePrivateMediaAccess(input: {
  userId: string | null;
  admin: AdminSession | null;
  uploaderUserId: string;
  ownerType: string;
  ownerId: string;
  usage: string;
  entityOwnerUserId?: string | null;
  managerUserIds?: string[];
  reviewerUserIds?: string[];
  supportUserIds?: string[];
}) {
  if (
    input.admin &&
    hasPermission(
      input.admin,
      input.usage === "evidence"
        ? ["evidence.view", "risk.manage"]
        : ["media.view", "product_media.view"],
    )
  ) {
    return { allowed: true as const, reason: "admin" as const };
  }
  const userId = input.userId?.trim() || "";
  if (!userId) return { allowed: false as const, reason: "denied" as const };
  if (input.uploaderUserId === userId) {
    return { allowed: true as const, reason: "uploader" as const };
  }
  if (input.ownerType === "user" && input.ownerId === userId) {
    return { allowed: true as const, reason: "direct-owner" as const };
  }
  if (input.entityOwnerUserId === userId) {
    return { allowed: true as const, reason: "entity-owner" as const };
  }
  if (input.managerUserIds?.includes(userId)) {
    return { allowed: true as const, reason: "explicit-manager" as const };
  }
  if (input.reviewerUserIds?.includes(userId)) {
    return { allowed: true as const, reason: "assigned-reviewer" as const };
  }
  if (input.supportUserIds?.includes(userId)) {
    return { allowed: true as const, reason: "assigned-support" as const };
  }
  return { allowed: false as const, reason: "denied" as const };
}
