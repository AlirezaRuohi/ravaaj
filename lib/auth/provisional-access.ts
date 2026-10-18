import { prisma } from "@/lib/db/prisma";

export async function isUnclaimedProvisionalUser(userId: string): Promise<boolean> {
  const record = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: "userAdminProfiles", recordId: userId } },
    select: { data: true },
  });
  const value = record?.data;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const profile = value as Record<string, unknown>;
  return profile.provisionedByAdmin === true && profile.claimStatus !== "handed_over";
}
