import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  adminLoginEndpointPath,
  adminLoginPath,
  INTERNAL_ADMIN_LOGIN_API,
  INTERNAL_ADMIN_LOGIN_PAGE,
  LEGACY_ADMIN_LOGIN_API,
  LEGACY_ADMIN_LOGIN_PAGE,
} from "@/lib/auth/admin-entry-path";

// Next 16 renamed `middleware` → `proxy`. This performs coarse cookie-presence
// gating only; authoritative session validation still happens in layouts and API
// handlers. It also emits a request-scoped CSP nonce so production pages do not
// need `script-src 'unsafe-inline'`.
const USER_COOKIE = "ravaj_session";
const ADMIN_COOKIE = "ravaj_admin_session";
const CONCEALED_NOT_FOUND_PATH = "/__concealed-not-found";

function contentSecurityPolicy(nonce: string) {
  const production = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self'${production ? "" : " 'unsafe-eval'"} 'unsafe-inline' https://va.vercel-scripts.com https://vercel.live`,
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
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const adminRewriteSource = request.headers.get("x-admin-entry-source");
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const csp = contentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-admin-entry-source");
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const finalize = (response: NextResponse) => {
    response.headers.set("Content-Security-Policy", csp);
    return response;
  };
  const pass = () => finalize(NextResponse.next({ request: { headers: requestHeaders } }));
  const conceal = () => {
    const url = request.nextUrl.clone();
    url.pathname = CONCEALED_NOT_FOUND_PATH;
    url.search = "";
    const response = NextResponse.rewrite(url);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return finalize(response);
  };

  const loginPath = adminLoginPath();
  const loginEndpoint = adminLoginEndpointPath();
  const trustedInternalRewrite = adminRewriteSource === loginPath;
  const rewriteAdminEntry = (target: string) => {
    const rewriteHeaders = new Headers(requestHeaders);
    rewriteHeaders.set("x-admin-entry-source", loginPath);
    return finalize(
      NextResponse.rewrite(new URL(target, request.url), {
        request: { headers: rewriteHeaders },
      }),
    );
  };

  if (normalizedPath === CONCEALED_NOT_FOUND_PATH) return pass();

  // Force the configured admin entry GET request to render the login page.
  // This prevents accidental rewrites to the session API when the public gate
  // path is opened directly in a browser.
  if (normalizedPath === loginPath && request.method === "GET") {
    const response = NextResponse.rewrite(new URL(INTERNAL_ADMIN_LOGIN_PAGE, request.url), {
      request: { headers: requestHeaders },
    });
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return finalize(response);
  }

  if (normalizedPath === loginPath && request.method === "POST") {
    return finalize(
      NextResponse.rewrite(new URL(INTERNAL_ADMIN_LOGIN_API, request.url), {
        request: { headers: requestHeaders },
      }),
    );
  }

  // The implementation routes and the former public entrypoints must never be
  // reachable directly. Only the deployment-configured path is exposed.
  if (normalizedPath === INTERNAL_ADMIN_LOGIN_PAGE || normalizedPath === INTERNAL_ADMIN_LOGIN_API) {
    return trustedInternalRewrite ? pass() : conceal();
  }

  if (normalizedPath === LEGACY_ADMIN_LOGIN_PAGE || normalizedPath === LEGACY_ADMIN_LOGIN_API) {
    return conceal();
  }

  if (normalizedPath === loginPath) {
    if (request.method === "POST") {
      return rewriteAdminEntry(INTERNAL_ADMIN_LOGIN_API);
    }

    const response = rewriteAdminEntry(INTERNAL_ADMIN_LOGIN_PAGE);
    response.headers.set("Cache-Control", "no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    return response;
  }

  if (normalizedPath === loginEndpoint) {
    return request.method === "POST" ? rewriteAdminEntry(INTERNAL_ADMIN_LOGIN_API) : conceal();
  }

  if (normalizedPath === "/admin" || normalizedPath.startsWith("/admin/")) {
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return conceal();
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
    "/api/system/admin-session",
    "/api/admin/auth/login",
  ],
};
