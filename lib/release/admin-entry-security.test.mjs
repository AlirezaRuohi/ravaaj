import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = async (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("admin entrypoint is deployment-configured and concealed behind rewrites", async () => {
  const proxy = await read("proxy.ts");
  const paths = await read("lib/auth/admin-entry-path.ts");
  const oldPage = await read("app/admin/login/page.tsx");
  const oldApi = await read("app/api/admin/auth/login/route.ts");

  assert.match(paths, /process\.env\.ADMIN_LOGIN_PATH/);
  assert.match(paths, /ADMIN_LOGIN_PATH_PATTERN/);
  assert.match(proxy, /normalizedPath === LEGACY_ADMIN_LOGIN_PAGE/);
  assert.match(proxy, /normalizedPath === LEGACY_ADMIN_LOGIN_API/);
  assert.match(proxy, /return conceal\(\)/);
  assert.match(proxy, /CONCEALED_NOT_FOUND_PATH/);
  assert.match(proxy, /NextResponse\.rewrite\(url\)/);
  assert.doesNotMatch(proxy, /new NextResponse\(null, \{ status: 404 \}\)/);
  assert.match(proxy, /requestHeaders\.delete\("x-admin-entry-source"\)/);
  assert.match(proxy, /adminRewriteSource === loginPath/);
  assert.match(proxy, /rewriteAdminEntry\(INTERNAL_ADMIN_LOGIN_PAGE\)/);
  assert.match(proxy, /request\.method === "POST" \? rewriteAdminEntry\(INTERNAL_ADMIN_LOGIN_API\) : conceal\(\)/);
  assert.match(oldPage, /notFound\(\)/);
  assert.doesNotMatch(oldPage, /AdminLoginForm|password|fetch\(/);
  assert.match(oldApi, /status: 404/);
  assert.doesNotMatch(oldApi, /verifyAdminCredentials|createAdminSession/);
});

test("admin entry form uses the concealed same-path session endpoint", async () => {
  const form = await read("app/system/admin-entry/AdminLoginForm.tsx");
  const css = await read("app/system/admin-entry/login.module.css");
  const route = await read("app/api/system/admin-session/route.ts");

  assert.match(form, /window\.location\.pathname\.replace/);
  assert.match(form, /src="\/icons\/ravaj2\.svg"/);
  assert.match(form, /ورود به پنل مدیریت/);
  assert.doesNotMatch(form, /فضای مدیریت|کنترل امن، تصمیم دقیق|دسترسی این بخش فقط برای اعضای مجاز تیم فعال است|دسترسی محافظت‌شده/);
  assert.match(form, /type="submit"/);
  assert.match(form, /aria-busy=\{loading\}/);
  assert.match(form, /role="alert"/);
  assert.match(css, /width: min\(100%, 28rem\)/);
  assert.match(css, /input:-webkit-autofill/);
  assert.match(css, /0 0 0 3px rgba\(109, 40, 217, 0\.1\)/);
  assert.doesNotMatch(css, /\.brandPanel|\.brandCopy|\.secureLabel|\.mobileBrand/);
  assert.match(route, /sameOrigin\(request\)/);
  assert.match(route, /Cache-Control", "no-store"/);
  assert.match(route, /admin-login-account/);
  assert.match(route, /ADMIN_REQUIRE_MFA/);
});
