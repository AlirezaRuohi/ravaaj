const LOCAL_UPLOAD_PREFIX = "/uploads/media/";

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

export function cacheBustedMediaUrl(value: string, token = Date.now()) {
  if (!value || value.startsWith("data:") || value.startsWith("blob:")) return value;
  const separator = value.includes("?") ? "&" : "?";
  return `${value}${separator}ravaj_retry=${token}`;
}
