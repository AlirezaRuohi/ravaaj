import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  newPersonalInvitationToken,
  parsePersonalInvitationInput,
  PERSONAL_INVITATION_ENTITY,
  PERSONAL_INVITATION_TOKEN_RE,
  publicPersonalInvitation,
} from "@/lib/invitations/personal";

export const dynamic = "force-dynamic";

const readPermissions = ["growth.manage", "users.view", "promotions.manage"];
const writePermissions = ["growth.manage", "promotions.manage", "communications.send_single"];

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return reply({ message: "ابتدا وارد پنل مدیریت شو." }, 401);
  if (!hasPermission(session, readPermissions)) return reply({ message: "دسترسی به دعوت‌نامه‌ها نداری." }, 403);

  const cursor = new URL(request.url).searchParams.get("cursor") ?? "";
  if (cursor && !PERSONAL_INVITATION_TOKEN_RE.test(cursor)) return reply({ message: "شناسه صفحه معتبر نیست." }, 400);

  const records = await prisma.adminRecord.findMany({
    where: { entity: PERSONAL_INVITATION_ENTITY },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 21,
    ...(cursor ? {
      skip: 1,
      cursor: { entity_recordId: { entity: PERSONAL_INVITATION_ENTITY, recordId: cursor } },
    } : {}),
  });
  const page = records.slice(0, 20);
  const nextCursor = records.length > 20 ? page[page.length - 1]?.recordId ?? null : null;
  return reply({ items: page.map(publicPersonalInvitation).filter(Boolean), nextCursor, canWrite: hasPermission(session, writePermissions) });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return reply({ message: "ابتدا وارد پنل مدیریت شو." }, 401);
  if (!hasPermission(session, writePermissions)) return reply({ message: "دسترسی ساخت دعوت‌نامه نداری." }, 403);
  if (!isSameOriginMutation(request)) return reply({ message: "مبدأ درخواست معتبر نیست." }, 403);
  const rate = await consumeRateLimit({ namespace: "admin-personal-invitation-create", identifier: session.adminId, limit: 30, windowSeconds: 3600 });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);

  const body = await readBoundedJsonObject(request, 4096);
  if (!body.ok) return reply({ message: body.message }, body.status);
  const parsed = parsePersonalInvitationInput(body.value);
  if (!parsed.ok) return reply({ message: parsed.message }, 400);

  const token = newPersonalInvitationToken();
  const auditContext = {
    actorAdminId: session.adminId, actorEmail: session.email,
    ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
  };
  const created = await prisma.$transaction(async (tx) => {
    const record = await tx.adminRecord.create({
      data: {
        entity: PERSONAL_INVITATION_ENTITY,
        recordId: token,
        status: "active",
        data: parsed.data,
      },
    });
    await appendAdminAudit(tx, auditContext, {
      actionType: "personal_invitation_create",
      targetEntity: PERSONAL_INVITATION_ENTITY,
      targetId: token,
      after: { active: true },
    });
    return record;
  });
  return reply({ ok: true, item: publicPersonalInvitation(created) }, 201);
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return reply({ message: "ابتدا وارد پنل مدیریت شو." }, 401);
  if (!hasPermission(session, writePermissions)) return reply({ message: "دسترسی ویرایش دعوت‌نامه نداری." }, 403);
  if (!isSameOriginMutation(request)) return reply({ message: "مبدأ درخواست معتبر نیست." }, 403);
  const rate = await consumeRateLimit({ namespace: "admin-personal-invitation-update", identifier: session.adminId, limit: 80, windowSeconds: 3600 });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);

  const body = await readBoundedJsonObject(request, 4096);
  if (!body.ok) return reply({ message: body.message }, body.status);
  const token = body.value.token;
  if (typeof token !== "string" || !PERSONAL_INVITATION_TOKEN_RE.test(token)) return reply({ message: "شناسه دعوت‌نامه معتبر نیست." }, 400);
  if (body.value.active !== undefined && typeof body.value.active !== "boolean") return reply({ message: "وضعیت معتبر نیست." }, 400);
  const hasFields = ["recipientName", "productName", "productUrl"].some((key) => Object.hasOwn(body.value, key));
  if (!hasFields && body.value.active === undefined) return reply({ message: "تغییری مشخص نشده است." }, 400);

  const previous = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: PERSONAL_INVITATION_ENTITY, recordId: token } },
  });
  if (!previous) return reply({ message: "دعوت‌نامه پیدا نشد." }, 404);
  const previousData = publicPersonalInvitation(previous);
  if (!previousData) return reply({ message: "اطلاعات دعوت‌نامه معتبر نیست." }, 409);

  const parsed = parsePersonalInvitationInput({
    recipientName: body.value.recipientName ?? previousData.recipientName,
    productName: body.value.productName ?? previousData.productName,
    productUrl: body.value.productUrl ?? previousData.productUrl,
  });
  if (!parsed.ok) return reply({ message: parsed.message }, 400);
  const active = typeof body.value.active === "boolean" ? body.value.active : previousData.active;

  const auditContext = {
    actorAdminId: session.adminId, actorEmail: session.email,
    ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
  };
  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.adminRecord.update({
      where: { entity_recordId: { entity: PERSONAL_INVITATION_ENTITY, recordId: token } },
      data: { data: parsed.data, status: active ? "active" : "revoked" },
    });
    await appendAdminAudit(tx, auditContext, {
      actionType: active === previousData.active ? "personal_invitation_update" : "personal_invitation_status_change",
      targetEntity: PERSONAL_INVITATION_ENTITY,
      targetId: token,
      before: { active: previousData.active },
      after: { active },
    });
    return record;
  });
  return reply({ ok: true, item: publicPersonalInvitation(updated) });
}

export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session) return reply({ message: "ابتدا وارد پنل مدیریت شو." }, 401);
  if (!hasPermission(session, writePermissions)) return reply({ message: "دسترسی حذف دعوت‌نامه نداری." }, 403);
  if (!isSameOriginMutation(request)) return reply({ message: "مبدأ درخواست معتبر نیست." }, 403);
  const rate = await consumeRateLimit({ namespace: "admin-personal-invitation-delete", identifier: session.adminId, limit: 30, windowSeconds: 3600 });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);
  const body = await readBoundedJsonObject(request, 1024);
  if (!body.ok) return reply({ message: body.message }, body.status);
  const token = body.value.token;
  if (typeof token !== "string" || !PERSONAL_INVITATION_TOKEN_RE.test(token)) return reply({ message: "شناسه دعوت‌نامه معتبر نیست." }, 400);

  const context = {
    actorAdminId: session.adminId, actorEmail: session.email,
    ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
  };
  try {
    await prisma.$transaction(async (tx) => {
      await tx.adminRecord.delete({
        where: { entity_recordId: { entity: PERSONAL_INVITATION_ENTITY, recordId: token } },
      });
      await appendAdminAudit(tx, context, {
        actionType: "personal_invitation_hard_delete",
        targetEntity: PERSONAL_INVITATION_ENTITY,
        targetId: token,
        reason: "Permanent deletion initiated by admin",
        after: { deleted: true },
      });
    });
    return reply({ ok: true, message: "دعوت‌نامه از جدول اصلی حذف شد." });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") return reply({ message: "دعوت‌نامه یافت نشد." }, 404);
    throw error;
  }
}
