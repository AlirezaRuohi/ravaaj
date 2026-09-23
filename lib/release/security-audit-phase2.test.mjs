import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const requestOtp = read("app/api/auth/request-otp/route.ts");
const passwordLogin = read("app/api/auth/password-login/route.ts");
const verifyOtp = read("app/api/auth/verify-otp/route.ts");
const passwordRecovery = read("app/api/auth/password-recovery/route.ts");
const passwordRecoveryStore = read("lib/auth/user-password-recovery.ts");
const adminStore = read("lib/admin/store.ts");
const adminRoute = read("app/api/admin/[[...route]]/route.ts");
const media = read("lib/admin/media-management.ts");
const mediaPrepare = read("lib/media/prepare-media-upload.ts");
const mediaPolicy = read("lib/media/upload-policy.ts");
const blogRoute = read("app/api/admin/blog/route.ts");
const blogDetailRoute = read("app/api/admin/blog/[id]/route.ts");
const categoryRoute = read("app/api/admin/content-categories/route.ts");

test("public OTP request does not disclose blocked-account state", () => {
  assert.match(requestOtp, /acceptedOtpResponse/);
  assert.match(requestOtp, /اگر این مشخصات امکان ورود داشته باشد/);
  assert.doesNotMatch(requestOtp, /errorCode:\s*"ACCOUNT_BLOCKED"/);
  assert.doesNotMatch(requestOtp, /accountStatus:\s*eligibility\.status[\s\S]*NextResponse\.json/);

  // Suppressed sends consume the same recipient cooldown/budget as accepted
  // provider sends, so the second request cannot become a status oracle.
  const eligibilityStart = requestOtp.indexOf("if (!eligibility.allowed)");
  const exposeDevStart = requestOtp.indexOf("const exposeDevCode", eligibilityStart);
  assert.ok(eligibilityStart >= 0 && exposeDevStart > eligibilityStart);
  const suppressed = requestOtp.slice(eligibilityStart, exposeDevStart);
  assert.match(suppressed, /reserveOtpSend\(recipient\)/);
  assert.match(suppressed, /createOtp\(result\.identifier\)/);
  assert.match(suppressed, /completeOtpSend\(recipient, reservation\.token, "accepted"\)/);
  assert.doesNotMatch(suppressed, /ACCOUNT_BLOCKED/);
});

test("password recovery uses the same public response for ineligible accounts", () => {
  assert.match(passwordRecovery, /اگر این مشخصات روی حسابی فعال باشد، کد بازیابی ارسال شد/);
  assert.doesNotMatch(passwordRecovery, /errorCode:\s*"ACCOUNT_BLOCKED"/);
  assert.doesNotMatch(passwordRecovery, /accountAccessMessage/);

  const ineligibleStart = passwordRecovery.indexOf("} else {", passwordRecovery.indexOf("if (result.eligible)"));
  const responseStart = passwordRecovery.indexOf("return NextResponse.json({", ineligibleStart);
  assert.ok(ineligibleStart >= 0 && responseStart > ineligibleStart);
  const suppressed = passwordRecovery.slice(ineligibleStart, responseStart);
  assert.match(suppressed, /completeOtpSend\(recipient, reservation\.token, "accepted"\)/);
  assert.doesNotMatch(suppressed, /releaseOtpSend\(recipient, reservation\.token\)/);

  assert.match(passwordRecoveryStore, /__rawag_password_recovery_decoy__/);
  assert.match(passwordRecoveryStore, /challengeUserId/);
  assert.match(passwordRecoveryStore, /attempts = 0/);
});

test("password and OTP completion do not reveal blocked account status", () => {
  assert.match(passwordLogin, /INVALID_LOGIN_MESSAGE/);
  const passwordBlocked = passwordLogin.slice(
    passwordLogin.indexOf("error instanceof UserAccessBlockedError"),
    passwordLogin.indexOf("isRedisDependencyError", passwordLogin.indexOf("error instanceof UserAccessBlockedError")),
  );
  assert.match(passwordBlocked, /status:\s*401/);
  assert.doesNotMatch(passwordBlocked, /message:\s*error\.message/);

  const otpBlocked = verifyOtp.slice(
    verifyOtp.indexOf("error instanceof UserAccessBlockedError"),
  );
  assert.match(otpBlocked, /status:\s*401/);
  assert.doesNotMatch(otpBlocked, /message:\s*error\.message/);
});

test("admin user mutations validate username before persistence and never return raw DB errors", () => {
  assert.match(adminStore, /adminUsernameValidationError/);
  assert.match(adminStore, /\^\[a-zA-Z0-9_\]\{3,24\}\$/);
  assert.match(adminStore, /adminUserMutationFailure/);

  const createStart = adminStore.indexOf("export async function createAdminUser");
  const updateStart = adminStore.indexOf("export async function updateAdminUser");
  const deleteStart = adminStore.indexOf("export async function deleteAdminUser");
  assert.ok(createStart >= 0 && updateStart > createStart && deleteStart > updateStart);

  const createSource = adminStore.slice(createStart, updateStart);
  const updateSource = adminStore.slice(updateStart, deleteStart);
  assert.match(createSource, /adminUsernameValidationError\(body\.username\)/);
  assert.match(updateSource, /adminUsernameValidationError\(body\.username\)/);
  assert.match(createSource, /adminUserMutationFailure/);
  assert.match(updateSource, /adminUserMutationFailure/);
  assert.doesNotMatch(createSource, /error:\s*error instanceof Error \? error\.message/);
  assert.doesNotMatch(updateSource, /error:\s*error instanceof Error \? error\.message/);
});

test("admin media failures expose managed messages while oversized input is a 400 policy error", () => {
  assert.match(media, /function mediaInternalFailure/);
  assert.match(media, /\[media:\$\{operation\}\] failed/);
  assert.match(media, /"upload-storage"/);
  assert.match(media, /"upload-record-persist"/);

  // Internal transcoder output remains server-side only.
  assert.doesNotMatch(mediaPrepare, /ویدیو سالم یا مطابق سیاست پردازش نیست:\s*\$\{message\}/);
  assert.match(mediaPrepare, /ویدیو سالم یا مطابق سیاست پردازش نیست\./);

  assert.match(mediaPolicy, /IMAGE_UPLOAD_MAX_BYTES = 6 \* 1024 \* 1024/);
  assert.match(mediaPolicy, /VIDEO_UPLOAD_MAX_BYTES = 80 \* 1024 \* 1024/);
  assert.match(mediaPolicy, /if \(bytes > policy\.maximumSizeInBytes\)/);
  assert.match(mediaPolicy, /حجم فایل زیاد است/);
});

test("secondary admin error surfaces use allow-listed or mapped responses", () => {
  for (const source of [blogRoute, blogDetailRoute]) {
    assert.match(source, /SAFE_ARTICLE_ERRORS/);
    assert.match(source, /databaseFailure\(error\)/);
    assert.match(source, /request_id: requestId/);
    assert.doesNotMatch(source, /const status = \/پیدا نشد\/\.test\(message\)/);
  }

  assert.match(categoryRoute, /SAFE_CATEGORY_ERRORS/);
  assert.match(categoryRoute, /databaseFailure\(error\)/);
  assert.match(categoryRoute, /request_id: requestId/);

  const approvalFailure = adminRoute.slice(
    adminRoute.indexOf('console.error("[admin:approval-execution] failed"'),
    adminRoute.indexOf('if (slug === "weekly-discovery"', adminRoute.indexOf('console.error("[admin:approval-execution] failed"')),
  );
  assert.match(approvalFailure, /request_id: requestId/);
  assert.doesNotMatch(approvalFailure, /error:\s*error instanceof Error \? error\.message/);
});
