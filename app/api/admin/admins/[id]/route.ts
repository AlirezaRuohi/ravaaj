import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession, isMissingAdminLinkColumn, isMissingFirstLoginColumn, revokeAllAdminSessions } from "@/lib/auth/admin-auth";
import { forgetAdminSchemaCapabilities, readAdminSchemaCapabilities, type AdminSchemaCapabilities } from "@/lib/auth/admin-schema";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { writeAdminAudit } from "@/lib/admin/audit-service";

function denied() { return NextResponse.json({ error: "فقط سوپرادمین به مدیریت ادمین‌ها دسترسی دارد." }, { status: 403 }); }
function safeAdmin(admin: { id: string; userId?: string | null; email: string; name: string; role: string; permissions: string[]; status: string; mfaEnabled: boolean; mustChangePassword?: boolean; lastSeenAt: Date | null; createdAt: Date }) {
  return { ...admin, userId: admin.userId ?? null, mustChangePassword: admin.mustChangePassword ?? false, lastSeenAt: admin.lastSeenAt?.toISOString() ?? null, createdAt: admin.createdAt.toISOString() };
}

const adminMutationSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, mustChangePassword: true, lastSeenAt: true, createdAt: true,
} as const;

const adminMutationWithoutFirstLoginSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

const adminMutationLegacySelect = {
  id: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

// Columns the database does not have yet are dropped from both the projection
// and the write payload; `safeAdmin` restores their defaults in the response.
function mutationSelectFor(capabilities: AdminSchemaCapabilities): typeof adminMutationSelect {
  if (!capabilities.linkedUserColumn) return adminMutationLegacySelect as unknown as typeof adminMutationSelect;
  if (!capabilities.firstLoginColumn) return adminMutationWithoutFirstLoginSelect as unknown as typeof adminMutationSelect;
  return adminMutationSelect;
}

function isAdminColumnDrift(error: unknown) {
  return isMissingFirstLoginColumn(error) || isMissingAdminLinkColumn(error);
}

async function findAdminForMutation(id: string) {
  const capabilities = await readAdminSchemaCapabilities();
  try {
    return await prisma.adminUser.findUnique({ where: { id }, select: mutationSelectFor(capabilities) });
  } catch (error) {
    if (!isAdminColumnDrift(error)) throw error;
    forgetAdminSchemaCapabilities();
    const legacy = await prisma.adminUser.findUnique({ where: { id }, select: adminMutationLegacySelect });
    return legacy ? { ...legacy, userId: null as string | null, mustChangePassword: false } : null;
  }
}

async function updateAdminForMutation(id: string, data: Record<string, unknown>) {
  const capabilities = await readAdminSchemaCapabilities();
  const payload = { ...data };
  if (!capabilities.firstLoginColumn) delete payload.mustChangePassword;
  if (!capabilities.linkedUserColumn) delete payload.userId;
  try {
    return await prisma.adminUser.update({ where: { id }, data: payload as never, select: mutationSelectFor(capabilities) });
  } catch (error) {
    if (!isAdminColumnDrift(error)) throw error;
    forgetAdminSchemaCapabilities();
    const legacyPayload = { ...payload };
    delete legacyPayload.mustChangePassword;
    delete legacyPayload.userId;
    const legacy = await prisma.adminUser.update({ where: { id }, data: legacyPayload as never, select: adminMutationLegacySelect });
    return { ...legacy, userId: null as string | null, mustChangePassword: false };
  }
}

function isForeignKeyBlock(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const databaseCode = "meta" in error ? String((error as { meta?: { code?: unknown } }).meta?.code ?? "") : "";
  return code === "P2003" || code === "P2014" || databaseCode === "23503";
}

/**
 * Removes one panel account. Every foreign key that points at `admin_users` is
 * declared `SET NULL` or `CASCADE`, so the plain delete is the normal path; the
 * retry only covers a database whose constraint predates that. The audit chain
 * is never rewritten here — `actorAdminId` is part of each row's hash, so the
 * application must leave `admin_audit_logs` to the database rule.
 */
async function removeAdminAccount(id: string) {
  await revokeAllAdminSessions(id, "admin_account_removed").catch((error: unknown) => {
    if (!isDatabaseSchemaDriftError(error)) throw error;
  });
  // `delete` returns the deleted row, so Prisma puts every model scalar in the
  // RETURNING clause and the statement fails on a database that is still missing
  // one of them. Only the id is ever needed here.
  const deleteAccount = () => prisma.adminUser.delete({ where: { id }, select: { id: true } });
  try {
    await deleteAccount();
    return;
  } catch (error) {
    if (!isForeignKeyBlock(error)) throw error;
  }
  const detachers = [
    () => prisma.passwordResetRequest.updateMany({ where: { requestedByAdminId: id }, data: { requestedByAdminId: null } }),
    () => prisma.passwordHistory.updateMany({ where: { changedByAdminId: id }, data: { changedByAdminId: null } }),
    () => prisma.adminSession.deleteMany({ where: { adminId: id } }),
  ];
  for (const detach of detachers) {
    await detach().catch((error: unknown) => {
      if (!isDatabaseSchemaDriftError(error)) throw error;
    });
  }
  await deleteAccount();
}

/** Blocks the two removals that would lock the panel or an admin out of it. */
async function guardAdminRemoval(before: { id: string; role: string; status: string }, session: { adminId: string }) {
  if (before.id === session.adminId) {
    return NextResponse.json({ error: "حساب ادمین جاری خودتان را نمی‌توانید حذف کنید." }, { status: 409 });
  }
  if (before.role === "super_admin" && before.status === "active") {
    const count = await prisma.adminUser.count({ where: { role: "super_admin", status: "active" } });
    if (count <= 1) return NextResponse.json({ error: "حداقل یک سوپرادمین فعال باید باقی بماند." }, { status: 409 });
  }
  return null;
}

/** Both removal paths answer a pending migration as a temporary outage, not a bug. */
function removalFailure(error: unknown, actorAdminId: string, targetId: string) {
  console.error("Admin removal failed", { actorAdminId, targetId, message: error instanceof Error ? error.message : String(error) });
  if (isDatabaseSchemaDriftError(error)) {
    return NextResponse.json({ error: "حذف ادمین تا اجرای workflow «Release database» ممکن نیست." }, { status: 503 });
  }
  return NextResponse.json({ error: "حذف ادمین انجام نشد." }, { status: 500 });
}

const MAX_BODY_BYTES = 16384;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const { id } = await context.params;
  const before = await findAdminForMutation(id);
  if (!before) return NextResponse.json({ error: "ادمین پیدا نشد." }, { status: 404 });
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (body.demoteToUser === true) {
    if (!before.userId) return NextResponse.json({ error: "این حساب به کاربر عادی متصل نیست." }, { status: 400 });
    const blocked = await guardAdminRemoval(before, session);
    if (blocked) return blocked;
    try {
      await removeAdminAccount(id);
    } catch (error) {
      return removalFailure(error, session.adminId, id);
    }
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_demoted_to_user", targetEntity: "admin_users", targetId: id, before: { userId: before.userId, role: before.role, status: before.status }, after: { userId: null, role: before.role, status: "removed" }, reason: "تنزل ادمین به کاربر" }).catch((error: unknown) => {
      console.error("Admin demotion audit failed", { actorAdminId: session.adminId, targetId: id, message: error instanceof Error ? error.message : String(error) });
    });
    return NextResponse.json({ message: "ادمین از فهرست ادمین‌ها خارج و به کاربر عادی برگردانده شد." });
  }
  const nextRole = String(body.role ?? before.role).trim();
  const nextStatus = body.status === "disabled" ? "disabled" : "active";
  if (before.role === "super_admin" && (nextRole !== "super_admin" || nextStatus !== "active")) {
    const count = await prisma.adminUser.count({ where: { role: "super_admin", status: "active" } });
    if (count <= 1) return NextResponse.json({ error: "حداقل یک سوپرادمین فعال باید باقی بماند." }, { status: 409 });
  }
  const data: Record<string, unknown> = {
    name: String(body.name ?? before.name).trim(),
    email: String(body.email ?? before.email).trim().toLowerCase(),
    role: nextRole,
    status: nextStatus,
    // PATCH must preserve the current value when omitted, while explicitly
    // accepting `false` so super-admins can disable MFA for an admin.
    mfaEnabled: body.mfaEnabled === undefined ? before.mfaEnabled : Boolean(body.mfaEnabled),
    permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : before.permissions,
  };
  if (!data.name || !data.email) return NextResponse.json({ error: "نام و ایمیل الزامی است." }, { status: 400 });
  if (body.password) {
    const validation = validatePasswordPolicy(body.password);
    if (!validation.ok) return NextResponse.json({ error: validation.message }, { status: 400 });
    data.passwordHash = await bcrypt.hash(validation.password, 12);
    data.mustChangePassword = true;
  }
  try {
    const admin = await updateAdminForMutation(id, data);
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_updated", targetEntity: "admin_users", targetId: id, before: { email: before.email, name: before.name, role: before.role, status: before.status, mfaEnabled: before.mfaEnabled }, after: { email: admin.email, name: admin.name, role: admin.role, status: admin.status, mfaEnabled: admin.mfaEnabled }, reason: "ویرایش تنظیمات ادمین" });

    const permissionsChanged =
      [...before.permissions].map(String).sort().join("\u0000") !==
      [...admin.permissions].map(String).sort().join("\u0000");
    const securityContextChanged = Boolean(body.password) ||
      before.email !== admin.email ||
      before.role !== admin.role ||
      before.status !== admin.status ||
      before.mfaEnabled !== admin.mfaEnabled ||
      permissionsChanged;

    // A changed credential or authorization context must not leave any old
    // browser session usable. This is intentionally stronger than relying on
    // per-request RBAC refresh alone because password changes have no DB role
    // delta for the session resolver to notice.
    if (securityContextChanged) {
      await revokeAllAdminSessions(
        id,
        body.password ? "password_changed_by_admin" : "admin_security_context_changed",
      );
    }

    return NextResponse.json({
      data: safeAdmin(admin),
      reloginRequired: securityContextChanged,
      message: securityContextChanged
        ? "نقش یا تنظیمات امنیتی ادمین ذخیره شد. نشست‌های قبلی او باطل شدند؛ برای اعمال دسترسی جدید باید مجدداً وارد پنل شود. اگر اولین ورود اوست، تغییر رمز اولیه هم الزامی است."
        : "تنظیمات ادمین ذخیره شد.",
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ error: "ویرایش ادمین انجام نشد." }, { status: 500 });
  }
}

/**
 * Deleting a panel account used to be reachable only through the
 * `demoteToUser` branch of PATCH, which requires a linked user row — so a
 * standalone admin, and every admin on a database that predates
 * `admin_users.userId`, could not be removed at all.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const { id } = await context.params;
  const before = await findAdminForMutation(id);
  if (!before) return NextResponse.json({ error: "ادمین پیدا نشد." }, { status: 404 });

  const blocked = await guardAdminRemoval(before, session);
  if (blocked) return blocked;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const reason = String(body.reason ?? new URL(request.url).searchParams.get("reason") ?? "").trim().slice(0, 1200)
    || "حذف حساب ادمین از پنل مدیریت";
  try {
    await removeAdminAccount(id);
  } catch (error) {
    return removalFailure(error, session.adminId, id);
  }
  // The row is already gone by the time the audit chain is appended, so a
  // failure there must not be reported as a failed deletion.
  let auditFailed = false;
  await writeAdminAudit(
    { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined },
    {
      actionType: "admin_deleted",
      targetEntity: "admin_users",
      targetId: id,
      before: { userId: before.userId, email: before.email, name: before.name, role: before.role, status: before.status },
      after: null,
      reason,
    },
  ).catch((error: unknown) => {
    auditFailed = true;
    console.error("Admin deletion audit failed", { actorAdminId: session.adminId, targetId: id, message: error instanceof Error ? error.message : String(error) });
  });
  const removed = before.userId ? "حساب ادمین حذف شد و کاربر متصل به آن به کاربر عادی برگشت." : "حساب ادمین حذف شد.";
  return NextResponse.json({ message: auditFailed ? `${removed} ثبت رویداد در Audit انجام نشد؛ وضعیت پایگاه‌داده را بررسی کنید.` : removed });
}
