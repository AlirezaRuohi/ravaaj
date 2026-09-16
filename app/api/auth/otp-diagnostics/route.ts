import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";
import { getSmsIrConfig } from "@/lib/communications/sms-ir-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms),
    ),
  ]);
}

export async function GET() {
  if (
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "fix/otp-production"
  ) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const smsConfig = getSmsIrConfig();
  const result = {
    redis: {
      configured: Boolean(process.env.REDIS_URL?.trim()),
      reachable: false,
      error: "" as string,
    },
    smsIr: {
      apiKeyConfigured: Boolean(smsConfig.apiKey),
      templateConfigured: Boolean(smsConfig.templateId),
      codeParameterConfigured: Boolean(smsConfig.codeParameter),
      reachable: false,
      httpStatus: null as number | null,
      providerStatus: null as number | null,
      providerMessage: "",
      error: "",
    },
    sessionSecret: {
      configured: Boolean(process.env.SESSION_SECRET?.trim()),
      longEnough: (process.env.SESSION_SECRET?.trim().length ?? 0) >= 32,
    },
  };

  try {
    await withTimeout(redis.ping(), 3_000);
    result.redis.reachable = true;
  } catch (error) {
    result.redis.error = error instanceof Error ? error.message : String(error);
  }

  if (smsConfig.apiKey) {
    try {
      const response = await fetch(smsConfig.healthcheckUrl, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "x-api-key": smsConfig.apiKey,
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5_000),
      });
      result.smsIr.httpStatus = response.status;
      const payload = (await response.json().catch(() => null)) as
        | { status?: number; message?: string }
        | null;
      result.smsIr.providerStatus =
        typeof payload?.status === "number" ? payload.status : null;
      result.smsIr.providerMessage = payload?.message ?? "";
      result.smsIr.reachable = response.ok;
    } catch (error) {
      result.smsIr.error = error instanceof Error ? error.message : String(error);
    }
  }

  const ok =
    result.redis.configured &&
    result.redis.reachable &&
    result.smsIr.apiKeyConfigured &&
    result.smsIr.templateConfigured &&
    result.smsIr.codeParameterConfigured &&
    result.smsIr.reachable &&
    result.sessionSecret.longEnough;

  return NextResponse.json(
    { ok, ...result },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
