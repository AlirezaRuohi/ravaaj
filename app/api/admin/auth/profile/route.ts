import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";

export async function PATCH(request: Request) {
  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) return NextResponse.json({ message: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name) return NextResponse.json({ message: "نام نمایشی الزامی است." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ message: "ایمیل معتبر وارد کنید." }, { status: 400 });
  try {
    const before = await prisma.adminUser.findUnique({ where: { id: session.adminId }, select: { id: true, name: true, email: true } });
    if (!before) return NextResponse.json({ message: "حساب ادمین پیدا نشد." }, { status: 404 });
    const admin = await prisma.adminUser.update({ where: { id: session.adminId }, data: { name, email }, select: { id: true, name: true, email: true } });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_profile_updated", targetEntity: "admin_users", targetId: session.adminId, before, after: admin, reason: "ویرایش نام و ایمیل حساب ادمین" });
    return NextResponse.json({ ok: true, data: admin, message: "نام و ایمیل حساب ذخیره شد." });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ message: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ message: "ذخیره اطلاعات حساب انجام نشد." }, { status: 500 });
  }
}
