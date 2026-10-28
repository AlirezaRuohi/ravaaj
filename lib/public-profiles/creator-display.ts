export const NEUTRAL_CREATOR_NAME = "سازنده رواج";

const PLACEHOLDER_CREATOR_NAMES = new Set([
  NEUTRAL_CREATOR_NAME,
  "سازنده محصول",
  "کاربر رواج",
  "نامشخص",
]);

export function resolveCreatorDisplayIdentity(
  name: string | null | undefined,
  profileHref?: string | null,
) {
  const normalizedName = name?.trim() ?? "";
  const isComplete = Boolean(normalizedName) && !PLACEHOLDER_CREATOR_NAMES.has(normalizedName);
  return {
    name: isComplete ? normalizedName : NEUTRAL_CREATOR_NAME,
    profileHref: isComplete ? profileHref?.trim() || null : null,
    isComplete,
  };
}
