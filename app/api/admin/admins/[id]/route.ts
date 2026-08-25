import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession, isMissingAdminLinkColumn, isMissingFirstLoginColumn } from "@/lib/auth/admin-auth";
import { forgetAdminSchemaCapabilities, readAdminSchemaCapabilities, type AdminSchemaCapabilities } from "@/lib/auth/admin-schema";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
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

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const { id } = await context.params;
  const before = await findAdminForMutation(id);
  if (!before) return NextResponse.json({ error: "ادمین پیدا نشد." }, { status: 404 });
  const body = await request.json().catch(() => ({}));
  if (body.demoteToUser === true) {
    if (!before.userId) return NextResponse.json({ error: "این حساب به کاربر عادی متصل نیست." }, { status: 400 });
    if (before.id === session.adminId) return NextResponse.json({ error: "نمی‌توانید حساب ادمین جاری خودتان را تنزل دهید." }, { status: 409 });
    if (before.role === "super_admin" && before.status === "active") {
      const count = await prisma.adminUser.count({ where: { role: "super_admin", status: "active" } });
      if (count <= 1) return NextResponse.json({ error: "حداقل یک سوپرادمین فعال باید باقی بماند." }, { status: 409 });
    }
    await prisma.adminUser.delete({ where: { id } });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_demoted_to_user", targetEntity: "admin_users", targetId: id, before: { userId: before.userId, role: before.role, status: before.status }, after: { userId: null, role: before.role, status: "removed" }, reason: "تنزل ادمین به کاربر" });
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
    return NextResponse.json({ data: safeAdmin(admin), message: "تنظیمات ادمین ذخیره شد." });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ error: "ویرایش ادمین انجام نشد." }, { status: 500 });
  }
}
