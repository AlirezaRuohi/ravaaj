import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { PRICING_PERMISSION } from "@/lib/revenue/plus-v2-admin-pricing";

export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET() {
  const session = await getAdminSession();
  if (!session || !hasPermission(session, PRICING_PERMISSION)) return json({ ok: false, code: "FORBIDDEN" }, 403);
  return json({ ok: false, code: "MOVED_TO_PRICING", path: "/admin/plus-v2/pricing" }, 410);
}
export async function PATCH() {
  return json({ ok: false, code: "MOVED_TO_PRICING",
    message: "مدیریت قیمت‌ها فقط از پنل مرکزی و با دلیل ثبت تغییر امکان‌پذیر است.",
    path: "/admin/plus-v2/pricing" }, 410);
}
