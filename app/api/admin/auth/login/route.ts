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

const passwordSchema = z.object({
  email: z.string().min(3),
  password: z.string().min(1),
});

const mfaSchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const mfa = mfaSchema.safeParse(body);
    if (mfa.success) {
      const verifyLimit = await consumeRateLimit({
        namespace: "admin-mfa-ip",
        identifier: getClientIp(req),
        limit: 20,
        windowSeconds: 15 * 60,
      });
      if (!verifyLimit.allowed) return rateLimitResponse(verifyLimit.retryAfter);

      const result = await verifyAdminMfaChallenge(mfa.data.challengeId, mfa.data.code);
      if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
      const admin = await prisma.adminUser.findUnique({ where: { id: result.adminId } });
      if (!admin || admin.status !== "active") {
        return NextResponse.json({ message: "حساب مدیریت در دسترس نیست." }, { status: 401 });
      }
      await createAdminSession(admin);
      return NextResponse.json({
        ok: true,
        admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
        redirectTo: "/admin",
      });
    }

    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ message: "ایمیل یا رمز عبور نامعتبر است." }, { status: 400 });

    const [ipLimit, accountLimit] = await Promise.all([
      consumeRateLimit({
        namespace: "admin-login-ip",
        identifier: getClientIp(req),
        limit: 12,
        windowSeconds: 15 * 60,
      }),
      consumeRateLimit({
        namespace: "admin-login-account",
        identifier: parsed.data.email.toLowerCase(),
        limit: 8,
        windowSeconds: 15 * 60,
      }),
    ]);
    if (!ipLimit.allowed || !accountLimit.allowed) {
      return rateLimitResponse(Math.max(ipLimit.retryAfter, accountLimit.retryAfter));
    }

    const admin = await verifyAdminCredentials(parsed.data.email, parsed.data.password);
    if (!admin) {
      return NextResponse.json({ message: "ایمیل یا رمز عبور اشتباه است." }, { status: 401 });
    }

    const requiresMfa = admin.mfaEnabled || process.env.ADMIN_REQUIRE_MFA === "true";
    if (requiresMfa) {
      const challenge = await createAdminMfaChallenge(admin.id);
      try {
        await deliverAdminMfa(admin.email, challenge.code);
      } catch (error) {
        await deleteAdminMfaChallenge(challenge.challengeId);
        console.error("Admin MFA delivery failed", error instanceof Error ? error.message : "unknown error");
        return NextResponse.json({ message: "ارسال کد دومرحله‌ای انجام نشد." }, { status: 503 });
      }
      return NextResponse.json({
        ok: true,
        mfaRequired: true,
        challengeId: challenge.challengeId,
        expiresIn: challenge.expiresIn,
        message: "کد دومرحله‌ای به ایمیل مدیر ارسال شد.",
      });
    }

    await createAdminSession(admin);

    return NextResponse.json({
      ok: true,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
      redirectTo: "/admin",
    });
  } catch {
    return NextResponse.json({ message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." }, { status: 500 });
  }
}
