import { NextRequest, NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeLocalBurstLimit, consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { SWAGGER_COOKIE, SWAGGER_SESSION_SECONDS, checkSwaggerPassword, createSwaggerSession, swaggerConfig, swaggerSecurityHeaders } from "@/lib/api-reference/user/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const config = swaggerConfig();
  if (!config) return new NextResponse(null, { status: 404, headers: swaggerSecurityHeaders() });
  if (!isSameOriginMutation(request)) return new NextResponse(null, { status: 403, headers: swaggerSecurityHeaders() });
  const ip = getClientIp(request);
  const burst = consumeLocalBurstLimit({ namespace: "swagger-login", identifier: ip, limit: 12, windowSeconds: 60 });
  if (!burst.allowed) return new NextResponse("Too many attempts", { status: 429, headers: swaggerSecurityHeaders({ "Retry-After": String(burst.retryAfter) }) });
  try {
    const limit = await consumeRateLimit({ namespace: "swagger-login", identifier: ip, limit: 12, windowSeconds: 15 * 60 });
    if (!limit.allowed) return new NextResponse("Too many attempts", { status: 429, headers: swaggerSecurityHeaders({ "Retry-After": String(limit.retryAfter) }) });
  } catch {
    return new NextResponse("Authentication temporarily unavailable", { status: 503, headers: swaggerSecurityHeaders() });
  }

  if (!(request.headers.get("content-type") ?? "").startsWith("application/x-www-form-urlencoded")) {
    return new NextResponse(null, { status: 415, headers: swaggerSecurityHeaders() });
  }
  if (Number(request.headers.get("content-length") ?? "0") > 4096) {
    return new NextResponse(null, { status: 413, headers: swaggerSecurityHeaders() });
  }
  const body = await request.text();
  if (body.length > 4096) return new NextResponse(null, { status: 413, headers: swaggerSecurityHeaders() });
  const input = new URLSearchParams(body);
  const username = input.get("username") ?? "";
  const password = input.get("password") ?? "";
  if (!checkSwaggerPassword(username, password, config)) {
    return NextResponse.redirect(new URL("/api-reference/user?error=1", request.url), { status: 303, headers: swaggerSecurityHeaders() });
  }

  const response = NextResponse.redirect(new URL("/api-reference/user", request.url), { status: 303, headers: swaggerSecurityHeaders() });
  response.cookies.set(SWAGGER_COOKIE, createSwaggerSession(config), {
    httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", path: "/api-reference/user", maxAge: SWAGGER_SESSION_SECONDS,
  });
  return response;
}
