import { prisma } from "@/lib/db/prisma";
import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";

export function adminSelectedAvatar(recordData: unknown): string | null {
  if (!recordData || typeof recordData !== "object" || Array.isArray(recordData)) return null;
  const data = recordData as Record<string, unknown>;
  if (data.provisionedByAdmin !== true || data.source !== "admin_provisioned") return null;
  return normalizePublicAvatarRef(data.avatarUrl);
}

export function isAdminProvisionedPublisher(recordData: unknown): boolean {
  if (!recordData || typeof recordData !== "object" || Array.isArray(recordData)) return false;
  const data = recordData as Record<string, unknown>;
  return data.provisionedByAdmin === true
    && data.source === "admin_provisioned"
    && data.claimStatus !== "handed_over";
}

export async function findAdminProvisionedPublisherAssets(ownerIds: readonly string[]) {
  const ids = [...new Set(ownerIds.filter(Boolean))];
  const result = new Map<string, string | null>();
  if (!ids.length) return result;
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: "userAdminProfiles", recordId: { in: ids } },
      select: { recordId: true, data: true },
    });
    for (const row of rows) {
      if (!isAdminProvisionedPublisher(row.data)) continue;
      result.set(row.recordId, adminSelectedAvatar(row.data));
    }
  } catch (error) {
    console.error("[products:admin-creator-avatar] explicit admin image lookup failed", error);
  }
  return result;
}

export async function findAdminSelectedAvatars(ownerIds: readonly string[]) {
  const assets = await findAdminProvisionedPublisherAssets(ownerIds);
  return new Map(
    [...assets].filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}
