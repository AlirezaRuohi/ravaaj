import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const GROWTH_CAPACITY_ENTITY = "rawag_plus_v2_growth_capacity";
export type GrowthSlotKind = "boost" | "consultation";
export const GROWTH_SLOT_KINDS: readonly GrowthSlotKind[] = ["boost", "consultation"];

export function isGrowthSlotKind(value: unknown): value is GrowthSlotKind {
  return value === "boost" || value === "consultation";
}

export function normalizeGrowthSlotCapacity(value: unknown): number {
  if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
  const slots = (value as { slots?: unknown }).slots;
  return typeof slots === "number" && Number.isSafeInteger(slots) && slots >= 0 && slots <= 100 ? slots : 0;
}

export async function growthSlotCapacity(db: Prisma.TransactionClient, kind: GrowthSlotKind): Promise<number> {
  const row = await db.adminRecord.findUnique({
    where: { entity_recordId: { entity: GROWTH_CAPACITY_ENTITY, recordId: kind } },
    select: { data: true },
  });
  return normalizeGrowthSlotCapacity(row?.data);
}

export async function readGrowthSlotCapacities() {
  const rows = await prisma.adminRecord.findMany({
    where: { entity: GROWTH_CAPACITY_ENTITY, recordId: { in: [...GROWTH_SLOT_KINDS] } },
    select: { recordId: true, data: true, updatedAt: true },
  });
  return Object.fromEntries(GROWTH_SLOT_KINDS.map(kind => {
    const found = rows.find(row => row.recordId === kind);
    return [kind, { slots: normalizeGrowthSlotCapacity(found?.data), updatedAt: found?.updatedAt.toISOString() ?? null }];
  })) as Record<GrowthSlotKind, { slots: number; updatedAt: string | null }>;
}
