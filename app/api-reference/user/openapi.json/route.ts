import { NextRequest, NextResponse } from "next/server";
import { SWAGGER_COOKIE, swaggerConfig, swaggerSecurityHeaders, validSwaggerSession } from "@/lib/swagger/access";
import base from "@/lib/swagger/openapi.json";
import panel1 from "@/lib/swagger/catalog/panel-1.json";
import panel2 from "@/lib/swagger/catalog/panel-2.json";
import panel3 from "@/lib/swagger/catalog/panel-3.json";
import panel4 from "@/lib/swagger/catalog/panel-4.json";
import panel5 from "@/lib/swagger/catalog/panel-5.json";
import panel6 from "@/lib/swagger/catalog/panel-6.json";
import auth from "@/lib/swagger/catalog/auth.json";
import related from "@/lib/swagger/catalog/related.json";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const spec = {
  ...base,
  info: {
    ...base.info,
    version: "2.0.0",
    description: "مستندات API رواج، شامل همه مسیرهای زیر /api/me، مسیرهای احراز هویت و خدمات مرتبط با پنل. متدها و پارامترهای شناخته‌شده از فایل‌های واقعی API استخراج شده‌اند؛ بعضی شِماهای بدنه و پاسخ، مقدماتی و عمومی هستند و مرجع نهایی قواعد اعتبارسنجی خود سرور است. نام کاربری و رمز Swagger صرفاً درگاه مشاهده مستندات است.",
  },
  tags: [
    ...base.tags,
    { name: "پنل کاربری", description: "نمای کلی، محصولات، نیازها، تراکنش‌ها، اعلان‌ها، حساب و سایر امکانات کاربر" },
    { name: "هویت و تیم", description: "فضاهای کاری، نقش‌ها، اعضای تیم، دعوت‌ها و تسویه" },
    { name: "ورود و امنیت", description: "ورود، نشست کاربر و تنظیمات امنیتی" },
    { name: "محتوا و رسانه", description: "محتوا، جستجو، آپلود و تعامل‌ها" },
  ],
  components: {
    securitySchemes: {
      rawagSession: {
        type: "apiKey",
        in: "cookie",
        name: "ravaj_session",
        description: "کوکی نشست واقعی کاربر در رواج. اطلاعات ورود Swagger به‌هیچ‌وجه این نشست را ایجاد نمی‌کند.",
      },
    },
  },
  paths: {
    ...base.paths,
    ...panel1.paths,
    ...panel2.paths,
    ...panel3.paths,
    ...panel4.paths,
    ...panel5.paths,
    ...panel6.paths,
    ...auth.paths,
    ...related.paths,
  },
};

export async function GET(request: NextRequest) {
  const config = swaggerConfig();
  if (!config) return new NextResponse(null, { status: 404, headers: swaggerSecurityHeaders() });
  if (!validSwaggerSession(request.cookies.get(SWAGGER_COOKIE)?.value, config)) {
    return NextResponse.json({ message: "ابتدا به مستندات API وارد شوید." }, { status: 401, headers: swaggerSecurityHeaders() });
  }
  return NextResponse.json(spec, { headers: swaggerSecurityHeaders() });
}
