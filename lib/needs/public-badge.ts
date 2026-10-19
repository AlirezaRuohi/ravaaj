export const MAX_PUBLIC_NEED_BADGE_LENGTH = 48;

export function readPublicNeedBadge(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return "";
  const value = (metadata as Record<string, unknown>).publicNeedBadge;
  return typeof value === "string" ? value.trim().slice(0, MAX_PUBLIC_NEED_BADGE_LENGTH) : "";
}
