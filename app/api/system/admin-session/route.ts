import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSession, verifyAdminCredentials } from "@/lib/auth/admin-auth";
import {
  createAdminMfaChallenge,
  deleteAdminMfaChallenge,
  verifyAdminMfaChallenge,
} from "@/lib/auth/admin-mfa";
import { deliverAdminMfa } from "@/lib/auth/delivery";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const passwordSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
}).strict();

const mfaSchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
}).strict();

function json(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { ...init, headers });
}

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const originHost = new URL(origin).hostname.toLowerCase();

    // Vercel can terminate TLS and rewrite hosts between the edge and the
    // function. Accept the public Rawag hosts while still rejecting unrelated
    // origins.
    if (originHost === "rawag.ir" || originHost === "www.rawag.ir") {
      return true;
    }

    const requestHosts = [
      request.headers.get("host"),
      request.headers.get("x-forwarded-host"),
      new URL(request.url).hostname,
    ]
      .filter(Boolean)
      .flatMap((value) => String(value).split(","))
      .map((value) => value.trim().toLowerCase().split(":")[0]);

    return requestHosts.includes(originHost);
  } catch {
    return false;
  }
}


function limited(retryAfter: number) {
  const response = rateLimitResponse(
    retryAfter,
    "تعداد تلاش‌ها بیش از حد مجاز است. کمی بعد دوباره امتحان کنید.",
  );
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ ok: false }, { status: 403 });

  try {
    const body = await request.json().catch(() => null);
    const mfa = mfaSchema.safeParse(body);

    if (mfa.success) {
      const verifyLimit = await consumeRateLimit({
        namespace: "admin-mfa-ip",
        identifier: getClientIp(request),
        limit: 20,
        windowSeconds: 15 * 60,
      });
      if (!verifyLimit.allowed) return limited(verifyLimit.retryAfter);

      const result = await verifyAdminMfaChallenge(mfa.data.challengeId, mfa.data.code);
      if (!result.ok) return json({ message: result.message }, { status: 400 });

      const admin = await prisma.adminUser.findUnique({ where: { id: result.adminId } });
      if (!admin || admin.status !== "active") {
        return json({ message: "اطلاعات ورود معتبر نیست." }, { status: 401 });
      }

      await createAdminSession(admin);
      return json({
        ok: true,
        admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
        redirectTo: "/admin",
      });
    }

    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return json({ message: "ایمیل یا رمز عبور معتبر نیست." }, { status: 400 });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const [ipLimit, accountLimit] = await Promise.all([
      consumeRateLimit({
        namespace: "admin-login-ip",
        identifier: getClientIp(request),
        limit: 12,
        windowSeconds: 15 * 60,
      }),
      consumeRateLimit({
        namespace: "admin-login-account",
        identifier: normalizedEmail,
        limit: 8,
        windowSeconds: 15 * 60,
      }),
    ]);
    if (!ipLimit.allowed || !accountLimit.allowed) {
      return limited(Math.max(ipLimit.retryAfter, accountLimit.retryAfter));
    }

    const admin = await verifyAdminCredentials(normalizedEmail, parsed.data.password);
    if (!admin) {
      return json({ message: "ایمیل یا رمز عبور صحیح نیست." }, { status: 401 });
    }

    const requiresMfa = admin.mfaEnabled || process.env.ADMIN_REQUIRE_MFA === "true";
    if (requiresMfa) {
      const challenge = await createAdminMfaChallenge(admin.id);
      try {
        await deliverAdminMfa(admin.email, challenge.code);
      } catch (error) {
        await deleteAdminMfaChallenge(challenge.challengeId);
        console.error(
          "Admin MFA delivery failed",
          error instanceof Error ? error.message : "unknown error",
        );
        return json(
          { message: "ارسال کد تأیید انجام نشد. لطفاً دوباره تلاش کنید." },
          { status: 503 },
        );
      }

      return json({
        ok: true,
        mfaRequired: true,
        challengeId: challenge.challengeId,
        expiresIn: challenge.expiresIn,
      });
    }

    await createAdminSession(admin);
    return json({
      ok: true,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
      redirectTo: "/admin",
    });
  } catch (error) {
    console.error(
      "Admin login request failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return json(
      { message: "ورود انجام نشد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  }
}
