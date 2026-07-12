import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";

export const dynamic = "force-dynamic";

async function withTimeout<T>(promise: Promise<T>, ms: number) {
  return Promise.race<T>([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

export async function GET() {
  const startedAt = Date.now();
  const [database, cache] = await Promise.allSettled([
    withTimeout(prisma.$queryRaw`SELECT 1`, 3_000),
    withTimeout(redis.ping(), 3_000),
  ]);
  const configuration = {
    sessionSecret: Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL === "https://rawag.ir",
    cron: Boolean(process.env.CRON_SECRET),
  };
  const ready = database.status === "fulfilled" && cache.status === "fulfilled" && configuration.sessionSecret && configuration.siteUrl && configuration.cron;
  return NextResponse.json({
    ok: ready,
    status: ready ? "ready" : "degraded",
    checks: {
      database: database.status === "fulfilled",
      redis: cache.status === "fulfilled",
      configuration: configuration.sessionSecret && configuration.siteUrl && configuration.cron,
    },
    responseTimeMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  }, { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
