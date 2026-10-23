import { NextRequest, NextResponse } from "next/server";
import { SWAGGER_COOKIE, swaggerConfig, swaggerSecurityHeaders, validSwaggerSession } from "@/lib/swagger/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const stylesheet = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui.css";
const bundle = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.33.3/swagger-ui-bundle.js";

function loginPage(error: boolean) {
  return "<!doctype html><html lang=\"fa\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>ورود به مستندات API رواج</title><style>"
  + "*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#f7f6fc;color:#16112f;display:grid;place-items:center;font-family:Tahoma,Arial,sans-serif;padding:20px}"
  + ".card{width:min(100%,440px);background:#fff;border:1px solid #e9e3fa;border-radius:30px;box-shadow:0 24px 60px #5631a51c;padding:34px}"
  + ".brand{display:inline-flex;align-items:center;gap:9px;border-radius:100px;background:#f1eaff;color:#632dbe;font-weight:800;padding:10px 15px;font-size:13px}"
  + "h1{font-size:25px;margin:22px 0 10px}p{color:#6d6880;line-height:2;font-size:13px;margin:0 0 22px}"
  + "label{display:block;margin:17px 0 8px;font-size:13px;font-weight:bold}input{width:100%;height:50px;padding:0 15px;border:1px solid #e7def7;border-radius:15px;outline:none;font-size:14px;background:#fdfcff}"
  + "input:focus{border-color:#8650e5;box-shadow:0 0 0 4px #eee5ff}button{width:100%;height:51px;background:linear-gradient(110deg,#6d32d7,#9858ec);border:0;border-radius:16px;color:#fff;font-size:14px;font-weight:bold;cursor:pointer;margin-top:25px}"
  + ".alert{background:#fff0f1;color:#b42337;border-radius:14px;padding:13px;font-size:12px;margin:12px 0}.note{font-size:11px;text-align:center;margin:20px 0 0}"
  + "</style></head><body><main class=\"card\"><span class=\"brand\">◈ RAWAG / API DOCS</span>"
  + "<h1>ورود به مستندات رواج</h1><p>برای مشاهده Swagger UI، نام کاربری و رمز مستندات را وارد کنید. این حساب فقط اجازه دیدن مستندات را دارد.</p>"
  + (error ? "<div role=\"alert\" class=\"alert\">نام کاربری یا رمز عبور صحیح نیست.</div>" : "")
  + "<form method=\"POST\" action=\"/swagger/login\" autocomplete=\"on\"><label for=\"username\">نام کاربری</label>"
  + "<input id=\"username\" name=\"username\" type=\"text\" maxlength=\"64\" required autocomplete=\"username\" dir=\"ltr\">"
  + "<label for=\"password\">رمز عبور</label><input id=\"password\" name=\"password\" type=\"password\" maxlength=\"256\" required autocomplete=\"current-password\" dir=\"ltr\">"
  + "<button type=\"submit\">ورود به Swagger</button></form><p class=\"note\">دسترسی محدود • نشست شش‌ساعته • محافظت‌شده با HTTPS</p>"
  + "</main></body></html>";
}

function docsPage() {
  return "<!doctype html><html lang=\"fa\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
  + "<title>Rawag API Docs | Swagger UI</title><link rel=\"stylesheet\" href=\"" + stylesheet + "\">"
  + "<style>body{margin:0;background:#f8f7fc;color:#1d1634;font-family:Tahoma,Arial,sans-serif}"
  + ".rawag-header{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:#fff;border-bottom:1px solid #eee7fa;padding:16px 22px}"
  + ".rawag-title{font-size:18px;font-weight:900}.rawag-sub{font-size:12px;color:#67617a;margin-top:5px}.actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap}"
  + ".actions a,.actions button{display:inline-flex;min-height:38px;align-items:center;border:1px solid #e6daf9;border-radius:12px;padding:8px 13px;font-size:12px;background:#f5efff;color:#6d32c8;text-decoration:none;font-weight:bold;cursor:pointer}"
  + ".topbar{display:none}.swagger-ui{direction:ltr}.swagger-ui .info .title{color:#311c64}.swagger-ui .opblock-tag{direction:rtl}"
  + ".swagger-ui .information-container{padding-top:10px}.alert{margin:18px 22px;padding:13px;border-radius:15px;border:1px solid #e6dcf6;background:#fff;font-size:12px;color:#6c598b;line-height:2}"
  + "</style></head><body><header class=\"rawag-header\"><div><div class=\"rawag-title\">رواج • مستندات API</div>"
  + "<div class=\"rawag-sub\">Swagger UI — دسترسی محدود به مستندات</div></div><div class=\"actions\">"
  + "<a href=\"/swagger/openapi.json\" target=\"_blank\" rel=\"noopener noreferrer\">فایل OpenAPI</a>"
  + "<form method=\"post\" action=\"/swagger/logout\"><button type=\"submit\">خروج</button></form>"
  + "</div></header><div class=\"alert\">ورود به Swagger مجوز APIهای خصوصی یا پنل مدیریت نیست. برای جلوگیری از تغییر داده‌های واقعی، Try it out فقط برای GET فعال است.</div>"
  + "<div id=\"swagger-ui\"></div>"
  + "<script src=\"" + bundle + "\" defer></script>"
  + "<script>window.addEventListener('load',function(){if(!window.SwaggerUIBundle){document.getElementById('swagger-ui').textContent='بارگذاری Swagger UI ناموفق بود. اتصال اینترنت و دسترسی به CDN را بررسی کنید.';return;}"
  + "window.SwaggerUIBundle({url:'/swagger/openapi.json',dom_id:'#swagger-ui',deepLinking:true,displayRequestDuration:true,docExpansion:'list',filter:true,"
  + "supportedSubmitMethods:['get'],validatorUrl:null,withCredentials:true,persistAuthorization:false,"
  + "requestInterceptor:function(req){req.credentials='same-origin';return req;}});});</script>"
  + "</body></html>";
}

export async function GET(request: NextRequest) {
  const config = swaggerConfig();
  if (!config) return new NextResponse(null, { status: 404, headers: swaggerSecurityHeaders() });
  const authorized = validSwaggerSession(request.cookies.get(SWAGGER_COOKIE)?.value, config);
  const html = authorized ? docsPage() : loginPage(request.nextUrl.searchParams.get("error") === "1");
  return new NextResponse(html, { status: 200, headers: swaggerSecurityHeaders({ "Content-Type": "text/html; charset=utf-8" }) });
}
