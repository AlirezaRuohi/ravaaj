import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Next 16 renamed `middleware` → `proxy`. This does coarse cookie-presence
// gating only (no Redis/Prisma here); authoritative session validation happens
// in the admin layout and in the API route handlers.
const USER_COOKIE = "ravaj_session";
const ADMIN_COOKIE = "ravaj_admin_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Expose the pathname to server components (so the admin layout can skip the
  // guard on the login page without a redirect loop).
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", pathname);
  const pass = () => NextResponse.next({ request: { headers: requestHeaders } });

  // Admin area — separate email/password session.
  if (pathname.startsWith("/admin")) {
    if (pathname.startsWith("/admin/login")) return pass();
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return pass();
  }

  // User area — phone/OTP session.
  if (pathname.startsWith("/me") || pathname.startsWith("/creator")) {
    if (!request.cookies.has(USER_COOKIE)) {
      const url = new URL("/auth", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    return pass();
  }

  return pass();
}

export const config = {
  matcher: ["/admin/:path*", "/me/:path*", "/creator/:path*"],
};
