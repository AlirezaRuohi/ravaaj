import { prisma } from "@/lib/db/prisma";
import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";

export function adminSelectedAvatar(recordData: unknown): string | null {
  if (!recordData || typeof recordData !== "object" || Array.isArray(recordData)) return null;
  const data = recordData as Record<string, unknown>;
  if (data.provisionedByAdmin !== true || data.source !== "admin_provisioned") return null;
  return normalizePublicAvatarRef(data.avatarUrl);
}

export async function findAdminSelectedAvatars(ownerIds: readonly string[]) {
  const ids = [...new Set(ownerIds.filter(Boolean))];
  const result = new Map<string, string>();
  if (!ids.length) return result;
  try {
    const rows = await prisma.adminRecord.findMany({
      where: { entity: "userAdminProfiles", recordId: { in: ids } },
      select: { recordId: true, data: true },
    });
    for (const row of rows) {
      const avatar = adminSelectedAvatar(row.data);
      if (avatar) result.set(row.recordId, avatar);
    }
  } catch (error) {
    console.error("[products:admin-creator-avatar] explicit admin image lookup failed", error);
  }
  return result;
}
