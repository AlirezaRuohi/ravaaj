import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { writeAdminAudit } from "@/lib/admin/audit-service";

function denied() { return NextResponse.json({ error: "فقط سوپرادمین به مدیریت ادمین‌ها دسترسی دارد." }, { status: 403 }); }
function safeAdmin(admin: { id: string; email: string; name: string; role: string; permissions: string[]; status: string; mfaEnabled: boolean; lastSeenAt: Date | null; createdAt: Date }) {
  return { ...admin, lastSeenAt: admin.lastSeenAt?.toISOString() ?? null, createdAt: admin.createdAt.toISOString() };
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const admins = await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, email: true, name: true, role: true, permissions: true, status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true } });
  return NextResponse.json({ data: admins.map(safeAdmin) });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  if (!isSuperAdmin(session)) return denied();
  const body = await request.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim();
  const role = String(body.role ?? "admin").trim();
  const status = body.status === "disabled" ? "disabled" : "active";
  const mfaEnabled = body.mfaEnabled !== false;
  const passwordResult = validatePasswordPolicy(body.password);
  if (!email || !name || !passwordResult.ok) return NextResponse.json({ error: passwordResult.ok ? "ایمیل و نام ادمین الزامی است." : passwordResult.message }, { status: 400 });
  try {
    const admin = await prisma.adminUser.create({ data: { email, name, role, status, mfaEnabled, permissions: Array.isArray(body.permissions) ? body.permissions.map(String) : [], passwordHash: await bcrypt.hash(passwordResult.password, 12) }, select: { id: true, email: true, name: true, role: true, permissions: true, status: true, mfaEnabled: true, lastSeenAt: true, createdAt: true } });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_created", targetEntity: "admin_users", targetId: admin.id, after: { email, name, role, status, mfaEnabled }, reason: "ساخت ادمین جدید" });
    return NextResponse.json({ data: safeAdmin(admin), message: "ادمین جدید ساخته شد." }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ error: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ error: "ساخت ادمین انجام نشد." }, { status: 500 });
  }
}
