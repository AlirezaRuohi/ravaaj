export type PlusCardDestination = { number: string; holder: string; bank: string };
export function plusCardDestination(): PlusCardDestination | null {
  const number = (process.env.RAWAG_PLUS_CARD_NUMBER ?? "").replace(/\D/g, "");
  const holder = (process.env.RAWAG_PLUS_CARD_HOLDER ?? "").trim();
  const bank = (process.env.RAWAG_PLUS_CARD_BANK ?? "").trim();
  if (!/^\d{16}$/.test(number) || holder.length < 3 || !bank) return null;
  return { number, holder, bank };
}
export function plusAddonUnitPrice(id: string): number | null {
  let configured: unknown;
  try { configured = JSON.parse(process.env.RAWAG_PLUS_ADDON_PRICES_JSON ?? "{}"); }
  catch { return null; }
  if (!configured || typeof configured !== "object" || Array.isArray(configured)) return null;
  const price = (configured as Record<string, unknown>)[id];
  return typeof price === "number" && Number.isSafeInteger(price) && price > 0 && price <= 1_000_000_000
    ? price : null;
}
export function plusAddonCanAcceptOrder(id: string) {
  return Boolean(plusCardDestination() && plusAddonUnitPrice(id));
}
