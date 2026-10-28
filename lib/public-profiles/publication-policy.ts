export const NEUTRAL_CREATOR_NAME = "سازنده رواج";

export type PublicCreatorProfileInput = {
  visibility: "private" | "public" | "unlisted" | string | null | undefined;
  followAccountIdentity: boolean;
  displayName?: string | null;
  accountName?: string | null;
  bio?: string | null;
};

export function publicCreatorProfileIssues(profile: PublicCreatorProfileInput): Record<string, string> {
  if (profile.visibility !== "public" && profile.visibility !== "unlisted") return {};
  const effectiveName = (profile.followAccountIdentity ? profile.accountName : profile.displayName)?.trim() || "";
  const errors: Record<string, string> = {};
  if (!effectiveName || effectiveName === NEUTRAL_CREATOR_NAME) {
    errors.displayName = profile.followAccountIdentity
      ? "برای انتشار، نام حساب را تکمیل کن یا حالت تنظیم مستقل را انتخاب کن."
      : "نام نمایشی عمومی را وارد کن.";
  }
  if (!profile.bio?.trim()) errors.bio = "برای انتشار، بخش درباره من را تکمیل کن.";
  return errors;
}

export function isPublicCreatorProfileReadable(profile: PublicCreatorProfileInput): boolean {
  if (profile.visibility !== "public" && profile.visibility !== "unlisted") return false;
  const name = (profile.followAccountIdentity ? profile.accountName : profile.displayName)?.trim();
  return Boolean(name && name !== NEUTRAL_CREATOR_NAME);
}

export function isPublicCreatorProfileComplete(profile: PublicCreatorProfileInput): boolean {
  return isPublicCreatorProfileReadable(profile)
    && Object.keys(publicCreatorProfileIssues(profile)).length === 0;
}
