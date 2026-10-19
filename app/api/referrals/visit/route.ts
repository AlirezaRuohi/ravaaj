import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { recordReferralVisit, REFERRAL_VISITOR_COOKIE, validReferralVisitorId, newReferralVisitorId } from "@/lib/auth/referral-analytics";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "مبدأ درخواست معتبر نیست." }, { status: 403 });
  const limit = await consumeRateLimit({
    namespace: "referral-visit",
    identifier: getClientIp(request),
    limit: 180,
    windowSeconds: 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await readBoundedJsonObject(request, 1024);
  if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status });
  const code = typeof body.value.code === "string" ? body.value.code : "";
  const store = await cookies();
  const existing = store.get(REFERRAL_VISITOR_COOKIE)?.value;
  const visitor = validReferralVisitorId(existing) ? existing! : newReferralVisitorId();
  const recorded = await recordReferralVisit(code, visitor);
  if (!recorded) return NextResponse.json({ message: "لینک معتبر نیست." }, { status: 404 });

  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
  if (!existing || existing !== visitor) response.cookies.set(REFERRAL_VISITOR_COOKIE, visitor, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 90,
  });
  return response;
}
