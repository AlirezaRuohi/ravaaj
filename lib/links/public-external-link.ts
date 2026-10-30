export type PublicOutboundEntity = "product" | "need" | "campaign" | "generic";
export type PublicLinkKind = "website" | "reference" | "social" | "email";
export type SocialNetworkKind = "instagram" | "telegram" | "whatsapp" | "x" | "linkedin" | "youtube" | "generic";

const PLATFORM_HOST = /(^|\.)(?:rawag|ravaaj)\.ir$/i;

export function normalizePublicExternalHref(value: string | null | undefined, kind: PublicLinkKind = "website") {
  const raw = String(value ?? "").trim();
  if (!raw) return "#";

  if (kind === "email") {
    const email = raw.replace(/^mailto:/i, "").trim();
    return email ? `mailto:${email}` : "#";
  }

  if (/^(mailto:|tel:)/i.test(raw)) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  return `https://${raw.replace(/^\/+/, "")}`;
}

export function formatPublicLinkText(value: string | null | undefined, kind: PublicLinkKind = "website") {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  if (kind === "email") {
    return raw.replace(/^mailto:/i, "").trim();
  }

  const href = normalizePublicExternalHref(raw, kind);
  if (!/^https?:\/\//i.test(href)) return raw;

  try {
    const url = new URL(href);
    const host = url.host.replace(/^www\./i, "");
    const pathname = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    const display = `${host}${pathname}${url.search}${url.hash}`;
    try {
      return decodeURI(display);
    } catch {
      return display;
    }
  } catch {
    return raw
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/+$/, "");
  }
}

export function withRawagReferral(
  value: string | null | undefined,
  options: {
    entityType?: PublicOutboundEntity;
    entitySlug?: string | null;
    placement?: string;
  } = {},
) {
  const href = normalizePublicExternalHref(value, "website");
  if (!/^https?:\/\//i.test(href)) return href;

  try {
    const url = new URL(href);
    if (PLATFORM_HOST.test(url.hostname)) return href;

    url.searchParams.set("utm_source", "ravaaj.ir");
    url.searchParams.set("utm_medium", "referral");
    url.searchParams.set("utm_campaign", `ravaaj_${options.entityType ?? "generic"}_detail`);
    if (options.placement) url.searchParams.set("utm_content", options.placement);
    if (options.entitySlug) url.searchParams.set("ravaaj_entity", options.entitySlug);

    return url.toString();
  } catch {
    return href;
  }
}

export function detectSocialNetwork(value: string | null | undefined, hint?: string | null): SocialNetworkKind {
  const text = `${hint ?? ""} ${value ?? ""}`.toLowerCase();

  if (/instagram|اینستاگرام/.test(text)) return "instagram";
  if (/telegram|تلگرام|t\.me\//.test(text)) return "telegram";
  if (/whatsapp|واتساپ|wa\.me\//.test(text)) return "whatsapp";
  if (/(^|[^a-z])x\.com\//.test(text) || /twitter|توییتر/.test(text)) return "x";
  if (/linkedin|لینکدین/.test(text)) return "linkedin";
  if (/youtube|youtu\.be|یوتیوب/.test(text)) return "youtube";

  return "generic";
}
