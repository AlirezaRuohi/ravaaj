import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { EMPTY_SITE_NOTICE, readStoredSiteNotice, validateSiteNotice } from "@/lib/notifications/site-notice";

export const dynamic = "force-dynamic";
const ENTITY = "site-notice";
const RECORD_ID = "current";
const REQUIRED_PERMISSION = "communications.send_bulk";

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, {
    ...init,
    headers: { "Cache-Control": "private, no-store", ...init?.headers },
  });
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return json({ error: "برای مدیریت اطلاعیه وارد شو." }, { status: 401 });
  if (!hasPermission(session, REQUIRED_PERMISSION)) return json({ error: "دسترسی انتشار اطلاعیه را نداری." }, { status: 403 });
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: ENTITY, recordId: RECORD_ID } },
    select: { data: true, updatedAt: true },
  });
  return json({ notice: row ? readStoredSiteNotice(row.data, row.updatedAt) ?? EMPTY_SITE_NOTICE : EMPTY_SITE_NOTICE });
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) return json({ error: "برای مدیریت اطلاعیه وارد شو." }, { status: 401 });
  if (!hasPermission(session, REQUIRED_PERMISSION)) return json({ error: "دسترسی انتشار اطلاعیه را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-site-notice", identifier: session.adminId, limit: 20, windowSeconds: 600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = await readBoundedJsonObject(request, 12 * 1024);
  if (!payload.ok) return json({ error: payload.message }, { status: payload.status });
  const parsed = validateSiteNotice(payload.value);
  if (!parsed.ok) return json({ error: parsed.error }, { status: 400 });

  const saved = await prisma.$transaction(async (tx) => {
    const where = { entity_recordId: { entity: ENTITY, recordId: RECORD_ID } };
    const before = await tx.adminRecord.findUnique({ where, select: { data: true } });
    const row = await tx.adminRecord.upsert({
      where,
      create: { entity: ENTITY, recordId: RECORD_ID, status: parsed.data.enabled ? "active" : "inactive", data: parsed.data as Prisma.InputJsonValue },
      update: { status: parsed.data.enabled ? "active" : "inactive", data: parsed.data as Prisma.InputJsonValue },
    });
    await appendAdminAudit(
      tx,
      { actorAdminId: session.adminId, actorEmail: session.email },
      { actionType: "site_notice.update", targetEntity: ENTITY, targetId: RECORD_ID, before: before?.data ?? {}, after: parsed.data },
    );
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  return json({ ok: true, notice: readStoredSiteNotice(saved.data, saved.updatedAt), message: parsed.data.enabled ? "اطلاعیه ذخیره و فعال شد." : "اطلاعیه غیرفعال شد." });
}
