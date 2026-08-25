import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession, isMissingAdminLinkColumn, isMissingFirstLoginColumn } from "@/lib/auth/admin-auth";
import {
  adminUniqueViolationField,
  forgetAdminSchemaCapabilities,
  insertAdminUserForSchema,
  readAdminSchemaCapabilities,
  type AdminSchemaCapabilities,
  type NewAdminUserInput,
} from "@/lib/auth/admin-schema";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { writeAdminAudit } from "@/lib/admin/audit-service";

function denied() { return NextResponse.json({ error: "فقط سوپرادمین به مدیریت ادمین‌ها دسترسی دارد." }, { status: 403 }); }
function safeAdmin(admin: { id: string; userId?: string | null; email: string; name: string; role: string; permissions: string[]; status: string; mfaEnabled: boolean; mustChangePassword?: boolean; lastSeenAt: Date | null; createdAt: Date }) {
  return { ...admin, userId: admin.userId ?? null, mustChangePassword: admin.mustChangePassword ?? false, lastSeenAt: admin.lastSeenAt?.toISOString() ?? null, createdAt: admin.createdAt.toISOString() };
}

const adminListSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, mustChangePassword: true, lastSeenAt: true, createdAt: true,
} as const;

const adminListWithoutFirstLoginSelect = {
  id: true, userId: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

const adminListLegacySelect = {
  id: true, email: true, name: true, role: true, permissions: true,
  status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true,
} as const;

// The columns a database is still missing are dropped from the projection, and
// `safeAdmin` restores their defaults. The wider type is reused so callers stay
// typed; the narrower rows only ever lose fields that `safeAdmin` fills in.
function adminSelectFor(capabilities: AdminSchemaCapabilities): typeof adminListSelect {
  if (!capabilities.linkedUserColumn) return adminListLegacySelect as unknown as typeof adminListSelect;
  if (!capabilities.firstLoginColumn) return adminListWithoutFirstLoginSelect as unknown as typeof adminListSelect;
  return adminListSelect;
}

async function createAdminRecord(input: NewAdminUserInput) {
  const capabilities = await readAdminSchemaCapabilities();
  if (capabilities.linkedUserColumn && capabilities.firstLoginColumn) {
    try {
      return await prisma.adminUser.create({ data: input, select: adminListSelect });
    } catch (error) {
      // The probe can be optimistic (it fails open), so a drift error here just
      // means the cached view of the schema is stale.
      if (!isDatabaseSchemaDriftError(error)) throw error;
      forgetAdminSchemaCapabilities();
    }
  }
  const current = await readAdminSchemaCapabilities();
  const { id } = await insertAdminUserForSchema(input, current);
  const created = await prisma.adminUser.findUnique({ where: { id }, select: adminSelectFor(current) });
  if (!created) throw new Error("Newly created admin row could not be read back");
  return created;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const capabilities = await readAdminSchemaCapabilities();
  try {
    const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminSelectFor(capabilities) });
    return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin(admin as Parameters<typeof safeAdmin>[0])) });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error) && !isMissingAdminLinkColumn(error)) throw error;
    forgetAdminSchemaCapabilities();
    const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminListLegacySelect });
    return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin({ ...(admin as object), userId: null, mustChangePassword: false } as Parameters<typeof safeAdmin>[0])) });
  }
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const body = await request.json().catch(() => ({}));
  const userId = String(body.userId ?? "").trim() || null;
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const role = String(body.role ?? "admin").trim();
  const status = body.status === "disabled" ? "disabled" : "active";
  const mfaEnabled = body.mfaEnabled !== false;
  const passwordResult = validatePasswordPolicy(body.password);
  let linkColumnAvailable = (await readAdminSchemaCapabilities()).linkedUserColumn;
  let sourceUser: { id: string; name: string | null; email: string | null; adminAccount?: { id: string } | null } | null = null;
  if (userId) {
    try {
      sourceUser = linkColumnAvailable
        ? await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, adminAccount: { select: { id: true } } } })
        : await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    } catch (error) {
      if (!isMissingAdminLinkColumn(error)) throw error;
      forgetAdminSchemaCapabilities();
      linkColumnAvailable = false;
      sourceUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    }
  }
  if (userId && !sourceUser) return NextResponse.json({ error: "کاربر انتخاب‌شده پیدا نشد." }, { status: 404 });
  if (userId && !linkColumnAvailable) return NextResponse.json({ error: "ارتقای کاربر تا زمان اعمال migration پایگاه‌داده در دسترس نیست." }, { status: 503 });
  if (sourceUser?.adminAccount) return NextResponse.json({ error: "این کاربر از قبل ادمین است." }, { status: 409 });
  const finalEmail = email || sourceUser?.email?.trim().toLowerCase() || "";
  const finalName = name || sourceUser?.name?.trim() || "";
  if (!finalEmail || !finalName || !passwordResult.ok) return NextResponse.json({ error: passwordResult.ok ? "ایمیل و نام ادمین الزامی است." : passwordResult.message }, { status: 400 });
  try {
    const admin = await createAdminRecord({ userId, email: finalEmail, name: finalName, role, status, mfaEnabled, mustChangePassword: true, permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [], passwordHash: await bcrypt.hash(passwordResult.password, 12) });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_created", targetEntity: "admin_users", targetId: admin.id, after: { userId, email: finalEmail, name: finalName, role, status, mfaEnabled }, reason: userId ? "ارتقای کاربر موجود به ادمین" : "ساخت ادمین جدید" });
    return NextResponse.json({ data: safeAdmin(admin), message: "ادمین جدید ساخته شد." }, { status: 201 });
  } catch (error) {
    const duplicate = adminUniqueViolationField(error);
    if (duplicate === "userId") return NextResponse.json({ error: "این کاربر از قبل ادمین است." }, { status: 409 });
    if (duplicate === "email") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    console.error("Admin creation failed", { actorAdminId: session.adminId, message: error instanceof Error ? error.message : String(error) });
    if (isDatabaseSchemaDriftError(error)) return NextResponse.json({ error: "ساخت ادمین تا اعمال migration پایگاه‌داده ممکن نیست. لطفاً workflow «Release database» را اجرا کنید." }, { status: 503 });
    return NextResponse.json({ error: "ساخت ادمین انجام نشد." }, { status: 500 });
  }
}
