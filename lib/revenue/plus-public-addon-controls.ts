import { prisma } from "@/lib/db/prisma";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { plusAddonCanAcceptOrder, plusCardDestination } from "@/lib/revenue/plus-addon-card-config";

export const ADDON_CONTROL_ENTITY = "rawag_plus_public_addons";

export type PlusPublicAddonState = { visible: boolean; enabled: boolean; deliveryReady: boolean; orderable: boolean };
export const PLUS_ADDON_CHECKOUT_READY = Boolean(plusCardDestination());
export type PlusPublicAddonStates = Record<string, PlusPublicAddonState>;

export function normalizeAddonControls(data: unknown): PlusPublicAddonState {
  const value = data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  const visible = value.visible !== false;
  const enabled = value.enabled !== false;
  const deliveryReady = value.deliveryReady === true;
  return {
    visible, enabled, deliveryReady,
    orderable: value.orderable === true && enabled && deliveryReady && PLUS_ADDON_CHECKOUT_READY,
  };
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
    [addon.id, { ...(overrides.get(addon.id) ?? normalizeAddonControls(null)), orderable: Boolean((overrides.get(addon.id) ?? normalizeAddonControls(null)).orderable && plusAddonCanAcceptOrder(addon.id)) }]
  ));
}
