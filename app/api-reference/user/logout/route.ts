import { NextRequest, NextResponse } from "next/server";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { SWAGGER_COOKIE, swaggerSecurityHeaders } from "@/lib/api-reference/user/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return new NextResponse(null, { status: 403, headers: swaggerSecurityHeaders() });
  const response = NextResponse.redirect(new URL("/api-reference/user", request.url), { status: 303, headers: swaggerSecurityHeaders() });
  response.cookies.set(SWAGGER_COOKIE, "", { path: "/api-reference/user", maxAge: 0, httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" });
  return response;
}
