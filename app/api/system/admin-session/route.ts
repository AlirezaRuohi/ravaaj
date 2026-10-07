import { NextResponse } from "next/server";
import { z } from "zod";
import { adminStatusMessage, createAdminSession, findAdminForAuth, verifyAdminLogin } from "@/lib/auth/admin-auth";
import {
  ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
  claimAdminOtpGmailTestBatch,
  createAdminMfaChallenge,
  deleteAdminMfaChallenge,
  refreshAdminMfaChallenge,
  releaseAdminOtpGmailTestBatch,
  verifyAdminMfaChallenge,
} from "@/lib/auth/admin-mfa";
import { deliverAdminMfa, deliverAdminMfaGmailTestBatch } from "@/lib/auth/delivery";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isRedisDependencyError, redisUnavailableResponse } from "@/lib/redis-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const passwordSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
  otpEmailTest: z.literal(true).optional(),
}).strict();

const mfaSchema = z.object({
  challengeId: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/),
}).strict();

const mfaResendSchema = z.object({
  action: z.literal("resend-mfa"),
  challengeId: z.string().uuid(),
}).strict();

function json(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Cache-Control", "no-store");
  return NextResponse.json(body, { ...init, headers });
}

function sameOrigin(request: Request) {
  // Fetch Metadata is evaluated by the browser before Vercel rewrites the
  // request, so it is stable even when x-forwarded-host points at an internal
  // deployment host. Browsers do not allow page JavaScript to forge this
  // header.
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite === "cross-site") return false;
  if (fetchSite === "same-origin") return true;

  const origin = request.headers.get("origin");
  if (!origin) {
    // Keep local/dev and non-browser operational calls working while still
    // rejecting an explicitly cross-site browser request above.
    return true;
  }

  try {
    const originUrl = new URL(origin);
    const candidates = [
      request.headers.get("host"),
      request.headers.get("x-forwarded-host"),
      request.headers.get("x-original-host"),
      new URL(request.url).host,
    ]
      .filter(Boolean)
      .flatMap((value) => String(value).split(","))
      .map((value) => value.trim().toLowerCase());

    const originHost = originUrl.host.toLowerCase();
    return candidates.includes(originHost);
  } catch {
    return false;
  }
}

async function readRequestBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (contentType.includes("application/json")) {
    return request.json().catch(() => null);
  }

  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const formData = await request.formData().catch(() => null);
    if (!formData) return null;
    return Object.fromEntries(formData.entries());
  }

  // The client normally sends JSON. Trying JSON as a final fallback keeps the
  // endpoint tolerant of proxies that strip Content-Type without accepting
  // arbitrary payload shapes.
  return request.json().catch(() => null);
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
    const body = await readRequestBody(request);
    const resend = mfaResendSchema.safeParse(body);

    if (resend.success) {
      const [ipLimit, challengeLimit] = await Promise.all([
        consumeRateLimit({
          namespace: "admin-mfa-resend-ip",
          identifier: getClientIp(request),
          limit: 6,
          windowSeconds: 15 * 60,
        }),
        consumeRateLimit({
          namespace: "admin-mfa-resend-challenge",
          identifier: resend.data.challengeId,
          limit: 4,
          windowSeconds: 15 * 60,
        }),
      ]);
      if (!ipLimit.allowed || !challengeLimit.allowed) {
        return limited(Math.max(ipLimit.retryAfter, challengeLimit.retryAfter));
      }

      const refreshed = await refreshAdminMfaChallenge(resend.data.challengeId);
      if (!refreshed.ok) {
        const headers = refreshed.reason === "cooldown"
          ? { "Retry-After": String(refreshed.retryAfter) }
          : undefined;
        return json(
          {
            message: refreshed.message,
            resendIn: refreshed.reason === "cooldown" ? refreshed.retryAfter : undefined,
            resetRequired: refreshed.reason === "expired",
          },
          { status: refreshed.reason === "cooldown" ? 429 : 400, headers },
        );
      }

      const admin = await findAdminForAuth({ id: refreshed.adminId });
      if (!admin || admin.status !== "active") {
        await deleteAdminMfaChallenge(resend.data.challengeId);
        return json(
          admin
            ? { message: adminStatusMessage(admin.status), resetRequired: true }
            : { message: "اطلاعات ورود معتبر نیست.", resetRequired: true },
          { status: admin ? 403 : 401 },
        );
      }

      try {
        await deliverAdminMfa(admin.email, refreshed.code, refreshed.expiresIn);
      } catch (error) {
        await deleteAdminMfaChallenge(resend.data.challengeId);
        console.error(
          "Admin MFA resend failed",
          error instanceof Error ? error.message : "unknown error",
        );
        return json(
          {
            message: "ارسال مجدد کد انجام نشد. برای امنیت، دوباره وارد شوید.",
            resetRequired: true,
          },
          { status: 503 },
        );
      }

      return json({
        ok: true,
        mfaRequired: true,
        challengeId: resend.data.challengeId,
        expiresIn: refreshed.expiresIn,
        resendIn: refreshed.resendIn,
        challengeExpiresIn: refreshed.challengeExpiresIn,
      });
    }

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

      const admin = await findAdminForAuth({ id: result.adminId });
      if (!admin || admin.status !== "active") {
        // The challenge itself was valid, so this 401 means the account was
        // removed or disabled between the two steps.
        console.warn("Admin login rejected", {
          reason: admin ? "account_not_active_at_mfa" : "account_missing_at_mfa",
          adminId: result.adminId,
          ...(admin ? { status: admin.status } : {}),
        });
        return json(
          admin
            ? { message: adminStatusMessage(admin.status), errorCode: "ADMIN_ACCOUNT_DISABLED" }
            : { message: "اطلاعات ورود معتبر نیست." },
          { status: admin ? 403 : 401 },
        );
      }

      await createAdminSession(admin, {
        ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip"),
        userAgent: request.headers.get("user-agent"),
      });
      return json({
        ok: true,
        admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
        redirectTo: admin.mustChangePassword ? "/admin/account" : "/admin",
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

    const login = await verifyAdminLogin(normalizedEmail, parsed.data.password);
    if (!login.ok) {
      // حساب غیرفعال قبل از ارسال کد دوعاملی رد می‌شود، با دلیل روشن.
      if (login.reason === "disabled") {
        return json({ message: login.message, errorCode: "ADMIN_ACCOUNT_DISABLED" }, { status: 403 });
      }
      return json({ message: "ایمیل یا رمز عبور صحیح نیست." }, { status: 401 });
    }
    const admin = login.admin;

    // The per-account switch is authoritative. A super-admin who turns
    // `mfaEnabled` off in /admin/admins is exempting that account on purpose,
    // and the panel already reports it as "خاموش"; ORing the deployment policy
    // on top kept mailing a code the UI said was disabled. `ADMIN_REQUIRE_MFA`
    // stays the fallback for a database that cannot report the flag, the
    // default for new accounts, and the guard on self-service opt-out in
    // /api/admin/auth/profile.
    const requiresMfa = typeof admin.mfaEnabled === "boolean"
      ? admin.mfaEnabled
      : process.env.ADMIN_REQUIRE_MFA === "true";
    if (requiresMfa) {
      const challenge = await createAdminMfaChallenge(admin.id);
      const gmailTestBatch = parsed.data.otpEmailTest === true
        ? await claimAdminOtpGmailTestBatch()
        : false;
      try {
        if (gmailTestBatch) {
          await deliverAdminMfaGmailTestBatch(
            admin.email,
            challenge.code,
            challenge.expiresIn,
          );
        } else {
          await deliverAdminMfa(admin.email, challenge.code, challenge.expiresIn);
        }
      } catch (error) {
        if (gmailTestBatch) {
          await releaseAdminOtpGmailTestBatch().catch(() => undefined);
        }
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
        resendIn: challenge.resendIn ?? ADMIN_MFA_RESEND_COOLDOWN_SECONDS,
        challengeExpiresIn: challenge.challengeExpiresIn,
        otpEmailTestBatchSent: gmailTestBatch,
      });
    }

    await createAdminSession(admin, {
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip"),
      userAgent: request.headers.get("user-agent"),
    });
    return json({
      ok: true,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
      redirectTo: admin.mustChangePassword ? "/admin/account" : "/admin",
    });
  } catch (error) {
    if (isRedisDependencyError(error)) {
      console.warn(
        "Admin login blocked by Redis dependency",
        error instanceof Error ? error.message : String(error),
      );
      const response = redisUnavailableResponse({
        code: "ADMIN_AUTH_STATE_STORE_UNAVAILABLE",
        message: "سرویس نشست مدیریت موقتاً در دسترس نیست. کمی بعد دوباره تلاش کنید.",
      });
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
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
