const LOCAL_UPLOAD_PREFIX = "/uploads/media/";
const CANONICAL_MEDIA_HOST = "rawag.ir";

export function isLocalRuntimeUploadUrl(value: unknown): boolean {
  return typeof value === "string" && value.trim().startsWith(LOCAL_UPLOAD_PREFIX);
}

export function isVercelBlobUrl(value: unknown): boolean {
  if (typeof value !== "string") return false;
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "blob.vercel-storage.com" || host.endsWith(".blob.vercel-storage.com");
  } catch {
    return false;
  }
}

function isPrivateHost(hostname: string) {
  const host = hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0" || host === "::1" ||
    /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}

export function isProductionRuntime() {
  return process.env.NODE_ENV === "production" || process.env.VERCEL === "1";
}

export function isDeploySafeMediaUrl(value: unknown, production = isProductionRuntime()): boolean {
  if (typeof value !== "string") return false;
  const url = value.trim();
  if (!url || url.startsWith("blob:") || url.startsWith("data:") || url.startsWith("file:")) return false;
  if (url.startsWith("//")) return false;
  if (url.startsWith("/")) {
    if (production && isLocalRuntimeUploadUrl(url)) return false;
    return !url.includes("..") && !url.includes("\\");
  }
  try {
    const parsed = new URL(url);
    if (production && parsed.protocol !== "https:") return false;
    if (!production && !["http:", "https:"].includes(parsed.protocol)) return false;
    return !isPrivateHost(parsed.hostname);
  } catch {
    return false;
  }
}

function configuredMediaHosts() {
  const values = [
    CANONICAL_MEDIA_HOST,
    "ravaaj.ir",
    "www.ravaaj.ir",
    ...(process.env.MEDIA_EXTERNAL_HOST_ALLOWLIST ?? "")
      .split(",")
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  ];
  try {
    const siteHost = new URL(process.env.NEXT_PUBLIC_SITE_URL || `https://${CANONICAL_MEDIA_HOST}`).hostname.toLowerCase();
    values.push(siteHost);
  } catch {
    // The canonical production host remains trusted even if an environment-specific
    // site URL is malformed (for example in a local/CI configuration).
  }
  for (const candidate of [process.env.SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_URL]) {
    if (!candidate) continue;
    try { values.push(new URL(candidate).hostname.toLowerCase()); } catch { /* ignore malformed optional URL */ }
  }
  return [...new Set(values)];
}

function hostMatches(hostname: string, pattern: string) {
  if (pattern.startsWith("*.")) {
    const root = pattern.slice(2);
    return hostname.endsWith(`.${root}`) && hostname !== root;
  }
  return hostname === pattern;
}

/**
 * Persisted media needs stronger guarantees than a normal public hyperlink.
 * Production accepts bundled `/public` assets, Vercel Blob, the canonical site
 * origin, the configured site origin, and explicitly allowlisted CDNs only.
 * This prevents a product banner from depending on an expiring/private URL that
 * works on the uploader's device.
 */
export function isTrustedPersistedMediaUrl(value: unknown, production = isProductionRuntime()): boolean {
  if (!isDeploySafeMediaUrl(value, production)) return false;
  const url = String(value).trim();
  if (url.startsWith("/")) return true;
  if (!production) return true;
  if (isVercelBlobUrl(url)) return true;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return configuredMediaHosts().some((pattern) => hostMatches(host, pattern));
  } catch {
    return false;
  }
}

export function cacheBustedMediaUrl(value: string, token = Date.now()) {
  if (!value || value.startsWith("data:") || value.startsWith("blob:")) return value;
  const separator = value.includes("?") ? "&" : "?";
  return `${value}${separator}ravaj_retry=${token}`;
}
