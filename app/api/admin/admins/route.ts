import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession, isMissingAdminLinkColumn, isMissingFirstLoginColumn } from "@/lib/auth/admin-auth";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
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

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  try {
    const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminListSelect });
    return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin(admin as Parameters<typeof safeAdmin>[0])) });
  } catch (error) {
    if (!isMissingFirstLoginColumn(error)) throw error;
    try {
      const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminListWithoutFirstLoginSelect });
      return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin({ ...(admin as object), mustChangePassword: false } as Parameters<typeof safeAdmin>[0])) });
    } catch (secondError) {
      if (!isMissingFirstLoginColumn(secondError)) throw secondError;
      const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: adminListLegacySelect });
      return NextResponse.json({ data: admins.map((admin: unknown) => safeAdmin({ ...(admin as object), userId: null, mustChangePassword: false } as Parameters<typeof safeAdmin>[0])) });
    }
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
  let linkColumnAvailable = true;
  let sourceUser: { id: string; name: string | null; email: string | null; adminAccount?: { id: string } | null } | null = null;
  if (userId) {
    try {
      sourceUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, adminAccount: { select: { id: true } } } });
    } catch (error) {
      if (!isMissingAdminLinkColumn(error)) throw error;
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
    const data = { userId, email: finalEmail, name: finalName, role, status, mfaEnabled, mustChangePassword: true, permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [], passwordHash: await bcrypt.hash(passwordResult.password, 12) };
    let admin;
    try {
      admin = await prisma.adminUser.create({ data, select: adminListSelect });
    } catch (error) {
      if (!isMissingFirstLoginColumn(error)) throw error;
      try {
        admin = await prisma.adminUser.create({ data: { ...data, mustChangePassword: undefined }, select: adminListWithoutFirstLoginSelect });
      } catch (secondError) {
        if (!isMissingAdminLinkColumn(secondError)) throw secondError;
        admin = await prisma.adminUser.create({ data: { ...data, userId: undefined, mustChangePassword: undefined }, select: adminListLegacySelect });
      }
    }
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_created", targetEntity: "admin_users", targetId: admin.id, after: { userId, email: finalEmail, name: finalName, role, status, mfaEnabled }, reason: userId ? "ارتقای کاربر موجود به ادمین" : "ساخت ادمین جدید" });
    return NextResponse.json({ data: safeAdmin(admin), message: "ادمین جدید ساخته شد." }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ error: "ساخت ادمین انجام نشد." }, { status: 500 });
  }
}
