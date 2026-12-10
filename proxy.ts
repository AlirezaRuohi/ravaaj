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
import { OTP_POLICY } from "@/lib/auth/otp-policy";
import { shouldNoindexPublicUrl } from "@/lib/seo/indexing-policy";

// Next 16 renamed `middleware` → `proxy`. This performs coarse cookie-presence
// gating only; authoritative session validation still happens in layouts and API
// handlers. It also emits a request-scoped CSP nonce so production pages do not
// need `script-src 'unsafe-inline'`.
const USER_COOKIE = "ravaj_session";
const ADMIN_COOKIE = "ravaj_admin_session";
const CONCEALED_NOT_FOUND_PATH = "/__concealed-not-found";
const BLOG_ADMIN_PATH = "/blog-admin";
const LEGACY_BLOG_ADMIN_PATH = "/admin/blog";


type ProxyBurstEntry = { count: number; resetAt: number };
const proxyBurstState = new Map<string, ProxyBurstEntry>();
const SENSITIVE_AUTH_BURST_LIMITS = new Map<string, { limit: number; windowMs: number }>([
  ["/api/auth/request-otp", { limit: OTP_POLICY.requestProxyBurstLimit, windowMs: OTP_POLICY.requestProxyBurstWindowSeconds * 1_000 }],
  ["/api/auth/verify-otp", { limit: 20, windowMs: 10_000 }],
  ["/api/auth/password-login", { limit: 16, windowMs: 10_000 }],
  ["/api/auth/password-recovery", { limit: 12, windowMs: 10_000 }],
  ["/api/launch-reminders", { limit: 12, windowMs: 10_000 }],
]);

function proxyClientIp(request: NextRequest) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "unknown";
}

function consumeProxyBurst(pathname: string, request: NextRequest) {
  const policy = SENSITIVE_AUTH_BURST_LIMITS.get(pathname);
  if (!policy || request.method !== "POST") return null;
  const now = Date.now();
  const key = `${pathname}:${proxyClientIp(request)}`;
  const current = proxyBurstState.get(key);
  const entry = !current || current.resetAt <= now
    ? { count: 0, resetAt: now + policy.windowMs }
    : current;
  entry.count += 1;
  proxyBurstState.set(key, entry);

  if (proxyBurstState.size > 5_000) {
    for (const [candidate, value] of proxyBurstState) {
      if (value.resetAt <= now) proxyBurstState.delete(candidate);
    }
    // High-cardinality botnets can keep all entries live. Keep this defensive
    // cache bounded so the protection itself cannot become a memory DoS vector.
    while (proxyBurstState.size > 5_000) {
      const oldestKey = proxyBurstState.keys().next().value as string | undefined;
      if (!oldestKey) break;
      proxyBurstState.delete(oldestKey);
    }
  }

  if (entry.count <= policy.limit) return null;
  return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
}

function contentSecurityPolicy(nonce: string, pathname: string) {
  const swagger = pathname.startsWith("/api-reference/");
  const production = process.env.NODE_ENV === "production";
  return [
    "default-src 'self'",
    `script-src 'self'${production ? "" : " 'unsafe-eval'"} 'unsafe-inline' https://va.vercel-scripts.com https://vercel.live${swagger ? " https://cdn.jsdelivr.net" : ""}`,
    `style-src 'self' 'unsafe-inline'${swagger ? " https://cdn.jsdelivr.net" : ""}`,
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    // Presigned uploads use the Blob API; object URLs may use a store subdomain.
    "connect-src 'self' https://vitals.vercel-insights.com https://*.vercel-insights.com https://vercel.com/api/blob/ https://blob.vercel-storage.com https://*.blob.vercel-storage.com",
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
  const csp = contentSecurityPolicy(nonce, normalizedPath);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-admin-entry-source");
  requestHeaders.set("x-pathname", pathname);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const finalize = (response: NextResponse) => {
    response.headers.set("Content-Security-Policy", csp);
    if ((request.method === "GET" || request.method === "HEAD") && shouldNoindexPublicUrl(normalizedPath, request.nextUrl.searchParams.keys()) && !response.headers.has("X-Robots-Tag")) {
      response.headers.set("X-Robots-Tag", "noindex, follow");
    }
    const incomingCode = normalizedPath === "/" && request.method === "GET" ? request.nextUrl.searchParams.get("ref")?.trim().toUpperCase() : null;
    if (incomingCode && /^[A-Z0-9-]{4,16}$/.test(incomingCode)) {
      response.cookies.set("ravaj_ref", incomingCode, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
    }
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

  const proxyRetryAfter = consumeProxyBurst(normalizedPath, request);
  if (proxyRetryAfter) {
    return finalize(NextResponse.json(
      { ok: false, message: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.", retryAfter: proxyRetryAfter },
      { status: 429, headers: { "Retry-After": String(proxyRetryAfter), "Cache-Control": "no-store" } },
    ));
  }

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

  if (normalizedPath === LEGACY_BLOG_ADMIN_PATH || normalizedPath.startsWith(`${LEGACY_BLOG_ADMIN_PATH}/`)) {
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return conceal();
    }
    const url = request.nextUrl.clone();
    url.pathname = `${BLOG_ADMIN_PATH}${normalizedPath.slice(LEGACY_BLOG_ADMIN_PATH.length)}`;
    return finalize(NextResponse.redirect(url, 307));
  }

  if (normalizedPath === BLOG_ADMIN_PATH || normalizedPath.startsWith(`${BLOG_ADMIN_PATH}/`)) {
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return conceal();
    }
    return pass();
  }

  if (normalizedPath === "/admin" || normalizedPath.startsWith("/admin/")) {
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return conceal();
    }
    return pass();
  }

  if (pathname.startsWith("/me") || pathname === "/creator" || pathname.startsWith("/creator/")) {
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
    "/((?!api|_next/static|_next/image|sitemap.xml|robots.txt|74277773\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|otf)$).*)",
    "/api-reference/:path*",
    "/api/system/admin-session",
    "/api/admin/auth/login",
    "/api/auth/request-otp",
    "/api/auth/verify-otp",
    "/api/auth/password-login",
    "/api/auth/password-recovery",
    "/api/launch-reminders",
  ],
};
