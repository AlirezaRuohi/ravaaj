import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const usernamePolicy = read("lib/auth/username-policy.ts");
const postLoginState = read("lib/auth/post-login-state.ts");
const completeProfileRoute = read("app/api/auth/complete-profile/route.ts");
const profileRoute = read("app/api/auth/profile/route.ts");
const verifyOtpRoute = read("app/api/auth/verify-otp/route.ts");
const passwordLoginRoute = read("app/api/auth/password-login/route.ts");
const authFlowClient = read("components/auth/AuthFlowClient.tsx");
const completeProfilePage = read("app/complete-profile/page.tsx");
const dashboardLayout = read("app/(dashboard)/layout.tsx");
const completeProfileForm = read("components/auth/CompleteProfileForm.tsx");
const userAdminClient = read("app/admin/_components/UserAdminClient.tsx");
const userDetailClient = read("app/admin/_components/UserDetailClient.tsx");
const adminStore = read("lib/admin/store.ts");
const adminAuth = read("lib/auth/admin-auth.ts");
const adminAccountRoute = read("app/api/admin/admins/[id]/route.ts");
const authAbuse = read("lib/release/auth-abuse-hardening.test.mjs");
const adminPasswordRecovery = read("app/api/admin/auth/password-recovery/route.ts");

test("username rules reject numeric-only aliases everywhere", () => {
  assert.match(usernamePolicy, /USERNAME_LETTER_PATTERN = \/\[a-zA-Z\]\//);
  assert.match(usernamePolicy, /USERNAME_PATTERN = \/\^\[a-zA-Z0-9_\]\{3,24\}\$\//);
  assert.match(usernamePolicy, /!USERNAME_LETTER_PATTERN\.test\(username\)/);

  for (const source of [
    completeProfileRoute,
    profileRoute,
    completeProfileForm,
    authFlowClient,
    adminStore,
  ]) {
    assert.match(source, /validateUsernamePolicy/);
  }
});

test("post-login routing has one canonical precedence", () => {
  assert.match(postLoginState, /if \(input\.mustChangePassword\)/);
  assert.match(postLoginState, /redirectTo: "\/auth\/password\/change"/);
  assert.match(postLoginState, /if \(!input\.profileCompleted\)/);
  assert.match(postLoginState, /redirectTo: "\/complete-profile"/);
  assert.match(postLoginState, /redirectTo: "\/me"/);

  assert.match(verifyOtpRoute, /resolvePostLoginState/);
  assert.match(passwordLoginRoute, /resolvePostLoginState/);
  assert.match(authFlowClient, /const serverRedirect/);
  assert.match(authFlowClient, /serverRedirect === "\/complete-profile"/);
  assert.match(authFlowClient, /serverRedirect !== "\/me"/);
  assert.match(authFlowClient, /window\.location\.assign\(serverRedirect\)/);
});

test("onboarding and dashboard states are mutually exclusive", () => {
  assert.match(completeProfilePage, /if \(user\.profileCompleted\) redirect\("\/me"\)/);
  assert.match(dashboardLayout, /if \(user\.passwordCredential\?\.mustChangePassword\) redirect\("\/auth\/password\/change"\)/);
  assert.match(dashboardLayout, /if \(!user\.profileCompleted\) redirect\("\/complete-profile"\)/);

  assert.match(completeProfileRoute, /if \(before\.profileCompleted\)/);
  assert.match(completeProfileRoute, /PROFILE_ALREADY_COMPLETED/);
  assert.match(completeProfileRoute, /redirectTo: "\/me"/);
});

test("ordinary user records cannot masquerade as admin authorization", () => {
  assert.doesNotMatch(userAdminClient, /ACCESS_OPTIONS/);
  assert.doesNotMatch(userAdminClient, /form\.accessLevel/);
  assert.doesNotMatch(userAdminClient, /مالک سیستم/);
  assert.match(userAdminClient, /href="\/admin\/admins"/);
  assert.match(userAdminClient, /دسترسی مدیریتی از این پرونده قابل اعطا نیست/);
  assert.match(userDetailClient, /مشخصات و وضعیت حساب/);

  assert.match(adminStore, /USER_AUTHORIZATION_FIELDS/);
  assert.match(adminStore, /"accessLevel"/);
  assert.match(adminStore, /"role"/);
  assert.match(adminStore, /adminUserAuthorizationFieldError/);
  assert.match(adminStore, /delete data\.accessLevel/);
  assert.match(adminStore, /بخش «ادمین‌ها»/);
});

test("RBAC remains database-backed and role changes revoke sessions", () => {
  assert.match(adminAuth, /RBAC must reflect the current DB state/);
  assert.match(adminAuth, /findAdminForAuth\(\{ id: cached\.adminId \}\)/);
  assert.match(adminAccountRoute, /securityContextChanged/);
  assert.match(adminAccountRoute, /before\.role !== admin\.role/);
  assert.match(adminAccountRoute, /permissionsChanged/);
  assert.match(adminAccountRoute, /revokeAllAdminSessions/);
});

test("brute-force protections remain release-gated", () => {
  assert.match(passwordLoginRoute, /password-login-burst/);
  assert.match(passwordLoginRoute, /password-login-ip/);
  assert.match(passwordLoginRoute, /password-login-identity/);
  assert.match(passwordLoginRoute, /limit: 12, windowSeconds: 15 \* 60/);

  assert.match(adminPasswordRecovery, /namespace: "admin-password-recovery"/);
  assert.match(adminPasswordRecovery, /reserveOtpSend\(recipient\)/);
  assert.match(adminPasswordRecovery, /completeOtpSend\(recipient, reservation\.token, "accepted"\)/);
  assert.match(adminPasswordRecovery, /OTP_SEND_COOLDOWN_SECONDS/);

  assert.match(authAbuse, /OTP request rejects cheap bursts before distributed recipient state/);
  assert.match(authAbuse, /coarse proxy burst shield covers public authentication attack surfaces/);
});
