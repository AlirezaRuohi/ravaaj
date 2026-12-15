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
  assert.match(form, /new FormData\(event\.currentTarget\)/);
  assert.match(form, /formData\.get\("email"\)/);
  assert.match(form, /formData\.get\("password"\)/);
  assert.match(form, /password: submittedPassword/);
  assert.match(form, /AbortSignal\.timeout\(15_000\)/);
  assert.match(form, /caught\.name === "TimeoutError"/);
  assert.match(form, /name="email"/);
  assert.match(form, /name="password"/);
  assert.match(form, /name="code"/);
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
  assert.match(route, /Admin login request failed/);
});

test("authenticated admins skip the login page and invalid panel sessions return to login", async () => {
  const entryPage = await read("app/system/admin-entry/page.tsx");
  const adminLayout = await read("app/admin/layout.tsx");

  assert.match(entryPage, /getAdminSession\(\{ allowPasswordChange: true \}\)/);
  assert.match(entryPage, /redirect\(session\.mustChangePassword \? "\/admin\/account\?firstLogin=1" : "\/admin"\)/);
  assert.match(adminLayout, /getAdminSession\(\{ allowPasswordChange: true \}\)/);
  assert.match(adminLayout, /redirect\(adminLoginPath\(\)\)/);
  assert.doesNotMatch(adminLayout, /if \(!session\) \{\s*notFound\(\)/);
});

test("production release verifies admin credentials without silently resetting them", async () => {
  const ensureAdmin = await read("prisma/ensure-admin.ts");
  const workflow = await read(".github/workflows/release-database.yml");
  const releaseRunner = await read("scripts/db-release.mjs");

  assert.equal(JSON.parse(await read("package.json")).scripts["db:release"], "node scripts/db-release.mjs");
  assert.match(releaseRunner, /\["admin:ensure"\]/);
  assert.match(releaseRunner, /DATABASE_RELEASE_APPROVED === "true"/);
  assert.match(ensureAdmin, /bcrypt\.compare\(password, existing\.passwordHash\)/);
  assert.match(ensureAdmin, /ADMIN_ROTATE_PASSWORD === "true"/);
  assert.match(ensureAdmin, /No active admin exists/);
  assert.match(ensureAdmin, /ADMIN_SEED_PASSWORD does not match/);
  assert.doesNotMatch(ensureAdmin, /deleteMany|migrate reset|db push/);
  assert.match(workflow, /rotate_admin_password:/);
  assert.match(workflow, /secrets\.ADMIN_SEED_EMAIL/);
  assert.match(workflow, /secrets\.ADMIN_SEED_PASSWORD/);
  assert.match(workflow, /inputs\.rotate_admin_password/);
});
