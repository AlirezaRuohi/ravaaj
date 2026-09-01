/**
 * Strict CSRF gate for cookie-authenticated browser mutations.
 * Browser mutations must either explicitly report same-origin via Fetch Metadata
 * or present an Origin whose host matches the request host.
 */
export function isSameOriginMutation(request: Request) {
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site" || fetchSite === "same-site") return false;
  if (fetchSite === "same-origin") return true;

  const origin = request.headers.get("origin")?.trim();
  if (!origin) return false;

  try {
    const originUrl = new URL(origin);
    if (originUrl.protocol !== "https:" && originUrl.protocol !== "http:") return false;
    const requestUrl = new URL(request.url);
    const requestHost = requestUrl.host.toLowerCase();
    const headerHost = request.headers.get("host")?.split(",")[0]?.trim().toLowerCase() ?? "";
    const originHost = originUrl.host.toLowerCase();
    return originHost === requestHost || (!!headerHost && originHost === headerHost);
  } catch {
    return false;
  }
}
