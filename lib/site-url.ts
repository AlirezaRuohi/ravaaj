const DEFAULT_PUBLIC_SITE_URL = "https://ravaaj.ir";

export function getPublicSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return DEFAULT_PUBLIC_SITE_URL;

  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" && url.protocol !== "http:") return DEFAULT_PUBLIC_SITE_URL;

    const hostname = url.hostname.toLowerCase();
    if (
      hostname === "rawag.ir"
      || hostname === "www.rawag.ir"
      || hostname.endsWith(".rawag.ir")
      || hostname === "www.ravaaj.ir"
    ) {
      return DEFAULT_PUBLIC_SITE_URL;
    }

    return url.origin;
  } catch {
    return DEFAULT_PUBLIC_SITE_URL;
  }
}
