import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Next 16 renamed `middleware` → `proxy`. This performs coarse cookie-presence
// gating only; authoritative session validation still happens in layouts and API
// handlers. It also emits a request-scoped CSP nonce so production pages do not
// need `script-src 'unsafe-inline'`.
const USER_COOKIE = "ravaj_session";
const ADMIN_COOKIE = "ravaj_admin_session";

function contentSecurityPolicy(nonce: string) {
  const production = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${production ? "" : " 'unsafe-eval'"} https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://vitals.vercel-insights.com https://*.vercel-insights.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(production ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const csp = contentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const finalize = (response: NextResponse) => {
    response.headers.set("Content-Security-Policy", csp);
    return response;
  };
  const pass = () => finalize(NextResponse.next({ request: { headers: requestHeaders } }));

  if (pathname.startsWith("/admin")) {
    if (pathname.startsWith("/admin/login")) return pass();
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return finalize(NextResponse.redirect(new URL("/admin/login", request.url)));
    }
    return pass();
  }

  if (pathname.startsWith("/me") || pathname.startsWith("/creator")) {
    if (!request.cookies.has(USER_COOKIE)) {
      const url = new URL("/auth", request.url);
      url.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      return finalize(NextResponse.redirect(url));
    }
    return pass();
  }

  return pass();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|sitemap.xml|robots.txt|74277773\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
