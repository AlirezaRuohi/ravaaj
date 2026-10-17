import { prisma } from "@/lib/db/prisma";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";

export const ADDON_CONTROL_ENTITY = "rawag_plus_public_addons";

export type PlusPublicAddonState = { visible: boolean; enabled: boolean; standaloneSaleEnabled: boolean; fulfillmentReady: boolean; pricingMode: "quote" | "fixed" | "monthly"; unitPriceToman: number | null };
export type PlusPublicAddonStates = Record<string, PlusPublicAddonState>;

export function normalizeAddonControls(data: unknown): PlusPublicAddonState {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { visible: true, enabled: true, standaloneSaleEnabled: false, fulfillmentReady: false, pricingMode: "quote", unitPriceToman: null };
  const value = data as Record<string, unknown>;
  const pricingMode = value.pricingMode === "fixed" || value.pricingMode === "monthly" ? value.pricingMode : "quote";
  const unitPriceToman = Number.isSafeInteger(value.unitPriceToman) && Number(value.unitPriceToman) > 0 ? Number(value.unitPriceToman) : null;
  return { visible: value.visible !== false, enabled: value.enabled !== false, standaloneSaleEnabled: value.standaloneSaleEnabled === true, fulfillmentReady: value.fulfillmentReady === true, pricingMode, unitPriceToman };
}

export function validAddonId(id: string): boolean {
  return PLUS_ADDONS.some((addon) => addon.id === id);
}

export async function readPlusPublicAddonStates(): Promise<PlusPublicAddonStates> {
  const rows = await prisma.adminRecord.findMany({
    where: { entity: ADDON_CONTROL_ENTITY },
    select: { recordId: true, data: true },
  });
  const overrides = new Map(rows.map((row) => [row.recordId, normalizeAddonControls(row.data)]));
  return Object.fromEntries(PLUS_ADDONS.map((addon) =>
    [addon.id, overrides.get(addon.id) ?? { visible: true, enabled: true, standaloneSaleEnabled: false, fulfillmentReady: false, pricingMode: "quote", unitPriceToman: null }]
  ));
}
