export type MediaKind = "image" | "video" | "document";
export type MediaUsage =
  | "cover"
  | "gallery"
  | "icon"
  | "video"
  | "document"
  | "evidence"
  | "avatar"
  | "public_avatar"
  | "badge"
  | "other";
export type MediaOwnerType =
  | "product"
  | "need"
  | "idea"
  | "campaign"
  | "user"
  | "creator"
  | "admin"
  | "none";

export function cleanStr(value: unknown): string {
  return typeof value === "string"
    ? value.trim()
    : value == null
      ? ""
      : String(value).trim();
}

export function fa(date: Date) {
  return date.toLocaleString("fa-IR");
}

export function normalizeKind(value: unknown): MediaKind {
  const kind = cleanStr(value).toLowerCase();
  return kind === "video" || kind === "document" ? kind : "image";
}

export function normalizeUsage(value: unknown, kind: MediaKind): MediaUsage {
  const usage = cleanStr(value).toLowerCase();
  const aliases: Record<string, MediaUsage> = {
    "product-cover": "cover",
    "product-gallery": "gallery",
    "product-icon": "icon",
    "product-video": "video",
    "product-document": "document",
    "product-badge": "badge",
  };
  const normalized = aliases[usage] ?? usage;
  if (
    [
      "cover",
      "gallery",
      "icon",
      "video",
      "document",
      "evidence",
      "avatar",
      "public_avatar",
      "badge",
      "other",
    ].includes(normalized)
  )
    return normalized as MediaUsage;
  if (kind === "video") return "video";
  if (kind === "document") return "document";
  return "gallery";
}

export function normalizeOwnerType(value: unknown): MediaOwnerType {
  const raw = cleanStr(value).toLowerCase();
  const aliases: Record<string, MediaOwnerType> = {
    products: "product",
    product: "product",
    needs: "need",
    need: "need",
    ideas: "idea",
    idea: "idea",
    campaigns: "campaign",
    campaign: "campaign",
    hamrahi: "campaign",
    users: "user",
    user: "user",
    creators: "creator",
    creator: "creator",
    admin: "admin",
    none: "none",
    "": "none",
  };
  return aliases[raw] ?? "none";
}

