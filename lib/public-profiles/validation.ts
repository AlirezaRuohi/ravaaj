import { normalizeReadyAvatarId } from "@/lib/avatars";
import { isValidTextInput } from "@/lib/validation/input-validation";

export const PUBLIC_PROFILE_LIMITS = {
  displayName: 100,
  headline: 140,
  bio: 1200,
  location: 100,
  specialty: 48,
  specialties: 12,
  socialLinks: 8,
  portfolioLinks: 12,
  portfolioTitle: 80,
  portfolioId: 64,
  externalUrl: 500,
} as const;

export const PUBLIC_SOCIAL_LINK_KINDS = [
  "instagram",
  "linkedin",
  "github",
  "x",
  "telegram",
  "youtube",
  "aparat",
  "other",
] as const;

export type PublicSocialLinkKind = (typeof PUBLIC_SOCIAL_LINK_KINDS)[number];
export type PublicSocialLink = { kind: PublicSocialLinkKind; url: string };
export type PublicPortfolioLink = { id: string; title: string; url: string };

export function normalizePublicPortfolioLinks(value: unknown, legacyUrl: unknown = null): PublicPortfolioLink[] {
  if (!Array.isArray(value)) {
    const url = normalizePublicHttpUrl(legacyUrl);
    return url ? [{ id: "legacy", title: "", url }] : [];
  }
  const result: PublicPortfolioLink[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const item = entry as { id?: unknown; title?: unknown; url?: unknown };
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = cleanPublicText(item.title, PUBLIC_PROFILE_LIMITS.portfolioTitle) ?? "";
    if (!id || id.length > PUBLIC_PROFILE_LIMITS.portfolioId || seen.has(id)) continue;
    const url = normalizePublicHttpUrl(item.url);
    if (!url) continue;
    seen.add(id);
    result.push({ id, title, url });
    if (result.length >= PUBLIC_PROFILE_LIMITS.portfolioLinks) break;
  }
  return result;
}

export function parseStrictPublicPortfolioLinks(value: unknown):
  | { ok: true; links: PublicPortfolioLink[] }
  | { ok: false; message: string; index?: number; field?: "id" | "title" | "url" } {
  if (!Array.isArray(value)) return { ok: false, message: "ساختار نمونه‌کارها معتبر نیست." };
  if (value.length > PUBLIC_PROFILE_LIMITS.portfolioLinks)
    return { ok: false, message: `حداکثر ${PUBLIC_PROFILE_LIMITS.portfolioLinks} نمونه‌کار مجاز است.` };
  const links: PublicPortfolioLink[] = [];
  const ids = new Set<string>();
  for (let index = 0; index < value.length; index++) {
    const item = value[index] as Record<string, unknown> | null;
    if (!item || typeof item !== "object" || Array.isArray(item))
      return { ok: false, message: "اطلاعات نمونه‌کار معتبر نیست.", index };
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id || id.length > PUBLIC_PROFILE_LIMITS.portfolioId || ids.has(id))
      return { ok: false, message: "شناسه نمونه‌کار معتبر یا یکتا نیست.", index, field: "id" };
    if (typeof item.title !== "string" || !isValidTextInput(item.title, { max: PUBLIC_PROFILE_LIMITS.portfolioTitle }))
      return { ok: false, message: "عنوان نمونه‌کار بیش از حد طولانی یا نامعتبر است.", index, field: "title" };
    if (typeof item.url !== "string" || !item.url.trim() || item.url.trim().length > PUBLIC_PROFILE_LIMITS.externalUrl)
      return { ok: false, message: "نشانی نمونه‌کار را کامل و معتبر وارد کن.", index, field: "url" };
    const url = normalizePublicHttpUrl(item.url);
    if (!url) return { ok: false, message: "نشانی نمونه‌کار باید یک لینک عمومی معتبر باشد.", index, field: "url" };
    ids.add(id);
    links.push({ id, title: cleanPublicText(item.title, PUBLIC_PROFILE_LIMITS.portfolioTitle) ?? "", url });
  }
  return { ok: true, links };
}


const socialKinds = new Set<string>(PUBLIC_SOCIAL_LINK_KINDS);
const SOCIAL_HOST_RULES: Partial<Record<PublicSocialLinkKind, readonly string[]>> = {
  instagram: ["instagram.com"],
  linkedin: ["linkedin.com"],
  github: ["github.com"],
  x: ["x.com", "twitter.com"],
  telegram: ["t.me", "telegram.me"],
  youtube: ["youtube.com", "youtu.be"],
  aparat: ["aparat.com"],
};

function hostnameMatchesAllowedDomain(hostname: string, allowedDomain: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  const allowed = allowedDomain.toLowerCase();
  return host === allowed || host.endsWith(`.${allowed}`);
}

export function normalizePublicSocialUrl(kind: PublicSocialLinkKind, value: unknown) {
  const normalized = normalizePublicHttpUrl(value);
  if (!normalized) return null;
  const rules = SOCIAL_HOST_RULES[kind];
  if (!rules?.length) return normalized;
  try {
    const hostname = new URL(normalized).hostname;
    return rules.some((domain) => hostnameMatchesAllowedDomain(hostname, domain)) ? normalized : null;
  } catch { return null; }
}
const unsafeBidiControls = /[\u202A-\u202E\u2066-\u2069]/g;

export function cleanPublicText(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(unsafeBidiControls, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.slice(0, max) : null;
}

function isPrivateIpv4(hostname: string) {
  const parts = hostname.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return false;
  const octets = parts.map(Number);
  if (octets.some((value) => value < 0 || value > 255)) return false;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

function isUnsafePublicHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (isPrivateIpv4(host)) return true;
  // URL.hostname keeps IPv6 literals bracketed in current Node/browser implementations.
  const ipv6 = host.replace(/^\[/, "").replace(/\]$/, "");
  if (ipv6.includes(":")) {
    if (ipv6 === "::" || ipv6 === "::1") return true;
    const normalized = ipv6.toLowerCase();
    if (normalized.startsWith("fc") || normalized.startsWith("fd") || /^fe[89ab]/.test(normalized)) return true;
  }
  return false;
}

/**
 * Accept only user-clickable public HTTP(S) destinations. URLs are never
 * fetched by the backend. Local/private destinations are also rejected so a
 * public profile cannot entice visitors into requests against localhost/LAN.
 */
export function normalizePublicHttpUrl(value: unknown) {
  if (typeof value !== "string") return null;
  const raw = value.trim().slice(0, PUBLIC_PROFILE_LIMITS.externalUrl);
  if (!raw) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname || url.username || url.password || isUnsafePublicHostname(url.hostname)) return null;
    url.hash = "";
    return url.toString().slice(0, PUBLIC_PROFILE_LIMITS.externalUrl);
  } catch {
    return null;
  }
}


const TRUSTED_PUBLIC_IMAGE_HOSTS = [
  "rawag.ir",
  "www.rawag.ir",
  "ravaaj.ir",
  "www.ravaaj.ir",
  "public.blob.vercel-storage.com",
] as const;

function isTrustedPublicImageHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (TRUSTED_PUBLIC_IMAGE_HOSTS.includes(host as (typeof TRUSTED_PUBLIC_IMAGE_HOSTS)[number])) return true;
  return host.endsWith(".public.blob.vercel-storage.com");
}

/**
 * Public profile images are intentionally stricter than clickable links.
 * Images are fetched automatically by visitors' browsers, so arbitrary external
 * hosts would create a tracking-pixel/privacy surface on invite/profile pages.
 */
export function normalizePublicImageUrl(value: unknown) {
  const url = normalizePublicHttpUrl(value);
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !isTrustedPublicImageHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizePublicSpecialties(value: unknown) {
  if (!Array.isArray(value)) return [] as string[];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const specialty = cleanPublicText(entry, PUBLIC_PROFILE_LIMITS.specialty);
    if (!specialty) continue;
    const key = specialty.toLocaleLowerCase("fa-IR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(specialty);
    if (result.length >= PUBLIC_PROFILE_LIMITS.specialties) break;
  }
  return result;
}

export function normalizePublicSocialLinks(value: unknown): PublicSocialLink[] {
  if (!Array.isArray(value)) return [];
  const result: PublicSocialLink[] = [];
  const usedKinds = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as { kind?: unknown; url?: unknown };
    const kind = typeof candidate.kind === "string" ? candidate.kind.trim().toLowerCase() : "";
    if (!socialKinds.has(kind) || usedKinds.has(kind)) continue;
    const url = normalizePublicSocialUrl(kind as PublicSocialLinkKind, candidate.url);
    if (!url) continue;
    usedKinds.add(kind);
    result.push({ kind: kind as PublicSocialLinkKind, url });
    if (result.length >= PUBLIC_PROFILE_LIMITS.socialLinks) break;
  }
  return result;
}


/**
 * A person's public avatar can be one of Ravaj's non-secret preset avatar IDs
 * or a trusted HTTPS media URL. Arbitrary external image hosts and data URLs
 * are deliberately rejected because profile images load without a click.
 */
export function normalizePublicAvatarRef(value: unknown) {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw) return null;

  const readyAvatar = normalizeReadyAvatarId(raw);
  if (readyAvatar) return readyAvatar;

  return normalizePublicImageUrl(raw);
}

export function cleanPublicMultilineText(value: unknown, max: number) {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(unsafeBidiControls, "")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned ? cleaned.slice(0, max) : null;
}
