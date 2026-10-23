import { NextRequest, NextResponse } from "next/server";
import { SWAGGER_COOKIE, swaggerConfig, swaggerSecurityHeaders, validSwaggerSession } from "@/lib/swagger/access";
import spec from "@/lib/swagger/openapi.json";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const config = swaggerConfig();
  if (!config) return new NextResponse(null, { status: 404, headers: swaggerSecurityHeaders() });
  if (!validSwaggerSession(request.cookies.get(SWAGGER_COOKIE)?.value, config)) {
    return NextResponse.json({ message: "دسترسی به مستندات نیازمند ورود است." }, { status: 401, headers: swaggerSecurityHeaders() });
  }
  return NextResponse.json(spec, { headers: swaggerSecurityHeaders() });
}
