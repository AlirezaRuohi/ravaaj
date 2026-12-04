import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { changeCurrentAdminPassword } from "@/lib/auth/admin-password-recovery";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

const MAX_BODY_BYTES = 8192;

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ message: "درخواست از نشانی معتبر رواج ارسال نشده است." }, { status: 403 });
  }
  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) return NextResponse.json({ message: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "admin-password-change", identifier: `${session.adminId}:${getClientIp(request)}`, limit: 8, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const password = typeof body.password === "string" ? body.password : "";
  const confirmation = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  if (password.normalize("NFKC") !== confirmation.normalize("NFKC")) {
    return NextResponse.json({ message: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
  }
  const result = await changeCurrentAdminPassword(session.adminId, password, currentPassword);
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: 400 });
  return NextResponse.json({ ok: true, message: "رمز عبور ادمین با موفقیت تغییر کرد." });
}
