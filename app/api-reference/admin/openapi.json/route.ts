import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { swaggerSecurityHeaders } from "@/lib/swagger/access";
import admin1 from "@/lib/swagger/catalog/admin-1.json";
import admin2 from "@/lib/swagger/catalog/admin-2.json";
import admin3 from "@/lib/swagger/catalog/admin-3.json";
import admin4 from "@/lib/swagger/catalog/admin-4.json";
import admin5 from "@/lib/swagger/catalog/admin-5.json";
import admin6 from "@/lib/swagger/catalog/admin-6.json";
import generic from "@/lib/swagger/catalog/admin-generic.json";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const spec = {
  openapi: "3.0.3",
  info: {
    title: "Rawag Admin API",
    version: "1.0.0",
    description: "مستندات API مدیریت رواج. همه متدهای مشخص Handlerهای مدیریتی به همراه الگوهای مسیر عمومی مدیریت فهرست شده‌اند. برای مشاهده مستندات، نشست معتبر پنل مدیریت و مجوز audit.view الزامی است. اجازه اجرای درخواست‌ها در Swagger غیرفعال است. مجوزهای هر endpoint توسط API اصلی کنترل می‌شوند و شِماهای عمومی جایگزین اعتبارسنجی سمت سرور نیستند.",
  },
  servers: [{ url: "/", description: "Same-origin Rawag API" }],
  components: {
    securitySchemes: {
      rawagAdminSession: {
        type: "apiKey",
        in: "cookie",
        name: "ravaj_admin_session",
        description: "نشست مستقل ادمین رواج؛ ورود به مستندات، مجوزهای API را تغییر نمی‌دهد.",
      },
    },
  },
  paths: {
    ...generic.paths,
    ...admin1.paths,
    ...admin2.paths,
    ...admin3.paths,
    ...admin4.paths,
    ...admin5.paths,
    ...admin6.paths,
  },
};

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ADMIN_SESSION_REQUIRED" }, { status: 401, headers: swaggerSecurityHeaders() });
  if (!hasPermission(session, "audit.view")) return NextResponse.json({ error: "AUDIT_VIEW_REQUIRED" }, { status: 403, headers: swaggerSecurityHeaders() });
  return NextResponse.json(spec, { headers: swaggerSecurityHeaders() });
}
