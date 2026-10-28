import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";

const LEGACY_ADMIN_CREATOR_BIO = "محصول توسط ادمین رواج به نام این کاربر ثبت/ویرایش شده است.";

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function label(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text && text !== "سازنده رواج" ? text : null;
}

export function adminProductCreatorName(creatorName: string | null | undefined, metadata: unknown): string | null {
  const meta = record(metadata);
  const creator = record(meta.creator);
  const admin = record(meta.adminCreatorAttribution);
  const isAdmin = admin.source === "admin"
    || (typeof creator.bio === "string" && creator.bio.includes(LEGACY_ADMIN_CREATOR_BIO));
  if (!isAdmin) return null;
  return label(creatorName) || label(admin.displayName) || label(creator.name);
}

export function selectedProductPublisher(metadata: unknown): { displayName: string; image: string | null } | null {
  const presentation = record(record(metadata).publicProductMakerIdentity);
  if (presentation.source !== "owner_selected") return null;
  const displayName = label(presentation.displayName);
  if (!displayName) return null;
  return {
    displayName,
    image: normalizePublicAvatarRef(presentation.avatarRef),
  };
}
