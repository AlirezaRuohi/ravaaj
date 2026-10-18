import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { createReferralLink, listReferralLinks, updateReferralLink } from "@/lib/auth/referral-links";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد حساب شو." }, { status: 401 });
  return NextResponse.json({ links: await listReferralLinks(userId) });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد حساب شو." }, { status: 401 });
  const rate = await consumeRateLimit({ namespace: "referral-custom-link-user", identifier: userId, limit: 8, windowSeconds: 60 * 60 });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const ip = await consumeRateLimit({ namespace: "referral-custom-link-ip", identifier: getClientIp(request), limit: 24, windowSeconds: 60 * 60 });
  if (!ip.allowed) return rateLimitResponse(ip.retryAfter);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات لینک معتبر نیست." }, { status: 400 });
  const input = body as Record<string, unknown>;
  const result = await createReferralLink({ code: input.code, title: input.title, description: input.description, theme: input.theme, ownerUserId: userId, createdBy: "user", createdById: userId });
  return NextResponse.json(result.ok ? { ok: true, link: result.link } : { ok: false, message: result.message }, { status: result.ok ? 201 : result.status });
}

export async function PATCH(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد حساب شو." }, { status: 401 });
  const rate = await consumeRateLimit({ namespace: "referral-custom-link-user", identifier: userId, limit: 15, windowSeconds: 60 * 60 });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.code !== "string" || typeof input.active !== "boolean" && input.active !== undefined) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const result = await updateReferralLink({ code: input.code, actorUserId: userId, active: input.active as boolean | undefined, title: input.title, description: input.description, theme: input.theme });
  return NextResponse.json(result.ok ? { ok: true, link: result.link } : { ok: false, message: result.message }, { status: result.ok ? 200 : result.status });
}
