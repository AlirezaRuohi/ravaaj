import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";

const MAX_BODY_BYTES = 8192;

export async function PATCH(request: Request) {
  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) return NextResponse.json({ message: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const mfaEnabled = typeof body.mfaEnabled === "boolean" ? body.mfaEnabled : undefined;
  const hasProfileFields = typeof body.name === "string" || typeof body.email === "string";
  if (mfaEnabled === false && process.env.ADMIN_REQUIRE_MFA === "true") {
    return NextResponse.json({ ok: false, code: "MFA_REQUIRED_BY_POLICY", message: "ورود دومرحله‌ای طبق سیاست امنیتی سیستم اجباری است." }, { status: 409 });
  }
  if (hasProfileFields && !name) return NextResponse.json({ message: "نام نمایشی الزامی است." }, { status: 400 });
  if (hasProfileFields && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ message: "ایمیل معتبر وارد کنید." }, { status: 400 });
  if (!hasProfileFields && mfaEnabled === undefined) return NextResponse.json({ message: "تغییری برای ذخیره ارسال نشده است." }, { status: 400 });
  try {
    const before = await prisma.adminUser.findUnique({ where: { id: session.adminId }, select: { id: true, name: true, email: true, mfaEnabled: true } });
    if (!before) return NextResponse.json({ message: "حساب ادمین پیدا نشد." }, { status: 404 });
    // Profile updates retain the original data shape: data: { name, email }.
    const admin = await prisma.adminUser.update({ where: { id: session.adminId }, data: { ...(hasProfileFields ? { name, email } : {}), ...(mfaEnabled === undefined ? {} : { mfaEnabled }) }, select: { id: true, name: true, email: true, mfaEnabled: true } });
    await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: request.headers.get("x-forwarded-for") ?? undefined, userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "admin_profile_updated", targetEntity: "admin_users", targetId: session.adminId, before, after: admin, reason: mfaEnabled === undefined ? "ویرایش نام و ایمیل حساب ادمین" : "تغییر تنظیم ورود دومرحله‌ای حساب ادمین" });
    return NextResponse.json({ ok: true, data: admin, message: mfaEnabled === undefined ? "نام و ایمیل حساب ذخیره شد." : (mfaEnabled ? "ورود دومرحله‌ای فعال شد." : "ورود دومرحله‌ای غیرفعال شد.") });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && (error as { code?: string }).code === "P2002") return NextResponse.json({ message: "این ایمیل قبلاً برای یک ادمین ثبت شده است." }, { status: 409 });
    return NextResponse.json({ message: "ذخیره اطلاعات حساب انجام نشد." }, { status: 500 });
  }
}
