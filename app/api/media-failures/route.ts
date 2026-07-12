import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isDeploySafeMediaUrl } from "@/lib/media/public-url";
import { findManagedMediaByUrl } from "@/lib/admin/media-management";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const limit = await consumeRateLimit({ namespace: "media-failure-report", identifier: getClientIp(request), limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = (await request.json().catch(() => ({}))) as { src?: string; path?: string };
  const src = String(body.src ?? "").trim().slice(0, 1200);
  const pagePath = String(body.path ?? "").trim().slice(0, 300);
  if (!src || !isDeploySafeMediaUrl(src)) return NextResponse.json({ ok: false }, { status: 400 });
  const managedMedia = await findManagedMediaByUrl(src);
  if (!managedMedia) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  const recordId = `MFAIL-${crypto.createHash("sha256").update(src).digest("hex").slice(0, 20).toUpperCase()}`;
  const existing = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "incidents", recordId } } });
  const previous = (existing?.data ?? {}) as { count?: number; paths?: unknown[] };
  const data = {
    id: recordId,
    title: "تصویر غیرقابل دریافت",
    status: "open",
    kind: "media_failure",
    severity: "medium",
    riskLevel: "high",
    src,
    count: Number(previous.count ?? 0) + 1,
    paths: Array.from(new Set([pagePath, ...(Array.isArray(previous.paths) ? previous.paths.map(String) : [])].filter(Boolean))).slice(0, 20),
    lastSeenAt: new Date().toISOString(),
    createdAt: existing?.createdAt.toISOString() ?? new Date().toISOString(),
  };
  await prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: "incidents", recordId } },
    create: { entity: "incidents", recordId, status: "open", riskLevel: "high", data: data as Prisma.InputJsonValue },
    update: { status: "open", data: data as Prisma.InputJsonValue },
  });
  return NextResponse.json({ ok: true });
}
