import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(`../../${relative}`, import.meta.url), "utf8");

test("header keeps the designed modal while gated interactions use auth2", () => {
  const header = read("components/layout/Header.tsx");
  const auth2Page = read("app/auth2/page.tsx");
  const interactions = read("lib/hooks/useEntityInteraction.ts");

  assert.match(header, /import AuthModal from/);
  assert.match(header, /setAuthModalOpen\(true\)/);
  assert.doesNotMatch(header, /href="\/auth"/);
  assert.match(auth2Page, /<AuthFlowClient/);
  assert.doesNotMatch(auth2Page, /redirect\("\/auth"\)/);
  assert.match(interactions, /\/auth2\?next=/);
});

test("both header modal and auth2 support email OTP", () => {
  const modal = read("components/auth/AuthModal.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const requestRoute = read("app/api/auth/request-otp/route.ts");

  assert.match(modal, /type AuthMode = "mobile" \| "email"/);
  assert.match(modal, /channel: mode === "email" \? "email" : "sms"/);
  assert.match(auth2, /setMode\("email"\)/);
  assert.match(requestRoute, /isEmailLoginEnabled/);
});

test("account settings save buttons follow real dirty state", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  assert.match(account, /const \[savedForm, setSavedForm\]/);
  assert.match(account, /disabled=\{saving \|\| !isProfileDirty\}/);
  assert.match(account, /disabled=\{!isProfileDirty \|\| saving\}/);
});

test("favicon metadata only references the supplied ravaj svg and ico files", () => {
  const layout = read("app/layout.tsx");
  const manifest = read("app/manifest.ts");
  assert.match(layout, /\/icons\/ravaj\.ico/);
  assert.match(layout, /\/icons\/ravaj\.svg/);
  assert.doesNotMatch(layout, /\/favicon\.ico|\/icon\.png|\/apple-icon\.png|\/api\/pwa-icon/);
  assert.match(manifest, /\/icons\/ravaj\.ico/);
  assert.match(manifest, /\/icons\/ravaj\.svg/);
  assert.doesNotMatch(manifest, /\/api\/pwa-icon/);
});


test("account email verification survives tab changes and uses a dedicated email template", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const requestRoute = read("app/api/auth/email/request/route.ts");
  const delivery = read("lib/auth/delivery.ts");

  assert.match(account, /rawag:account-email-verification/);
  assert.match(account, /readPendingEmailVerification\(user\.id\)/);
  assert.match(account, /savePendingEmailVerification\(pending\)/);
  assert.match(account, /autoComplete="one-time-code"/);
  assert.match(account, /تأیید ایمیل/);
  assert.match(requestRoute, /deliverAccountEmailVerification\(email, code, expiresIn\)/);
  assert.match(delivery, /کد تأیید ایمیل شما در رواج/);
  assert.match(delivery, /تأیید ایمیل حساب/);
});

test("every email code entrypoint restores its pending verification step", () => {
  const helper = read("lib/auth/client-email-code-session.ts");
  const auth = read("components/auth/AuthFlowClient.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const modal = read("components/auth/AuthModal.tsx");
  const admin = read("app/admin/login/page.tsx");
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");

  assert.match(helper, /window\.sessionStorage\.getItem/);
  assert.match(helper, /window\.sessionStorage\.setItem/);
  assert.match(helper, /window\.sessionStorage\.removeItem/);
  assert.doesNotMatch(helper, /(?:^|\n)\s*code\??\s*:/);

  for (const source of [auth, auth2, modal]) {
    assert.match(source, /readPendingEmailCodeSession\(SIGN_IN_EMAIL_CODE_SESSION_KEY\)/);
    assert.match(source, /savePendingEmailCodeSession\(SIGN_IN_EMAIL_CODE_SESSION_KEY/);
    assert.match(source, /clearPendingEmailCodeSession\(SIGN_IN_EMAIL_CODE_SESSION_KEY\)/);
    assert.match(source, /one-time-code/);
  }

  assert.match(admin, /readPendingEmailCodeSession\(ADMIN_EMAIL_CODE_SESSION_KEY\)/);
  assert.match(admin, /savePendingEmailCodeSession\(ADMIN_EMAIL_CODE_SESSION_KEY/);
  assert.match(admin, /pending\.challengeId/);
  assert.match(admin, /mfaSecondsLeft/);

  assert.match(account, /readPendingEmailVerification\(user\.id\)/);
  assert.match(account, /savePendingEmailVerification\(pending\)/);
});


test("account email form accepts localized OTP digits and email template stays minimal", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const delivery = read("lib/auth/delivery.ts");

  assert.match(account, /rounded-\[20px\] border border-slate-200\/80 bg-slate-50\/60 px-4 py-4/);
  assert.match(account, /h-12 shrink-0 items-center justify-center/);
  assert.match(account, /toEnglishDigits\(value\)\.replace\(\/\\D\/g, ""\)\.slice\(0, 5\)/);
  assert.match(account, /code: normalizedCode/);

  const auth = read("components/auth/AuthFlowClient.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const admin = read("app/admin/login/page.tsx");
  assert.match(auth, /toEnglishDigits\(rawValue\)\.replace\(\/\\D\/g, ""\)/);
  assert.match(auth2, /toEnglishDigits\(e\.target\.value\)\.replace\(\/\\D\/g, ""\)/);
  assert.match(admin, /toEnglishDigits\(e\.target\.value\)\.replace\(\/\\D\/g, ""\)/);
  assert.doesNotMatch(account, /bg-gradient-to-l from-violet-700 via-violet-600 to-fuchsia-600/);
  assert.doesNotMatch(account, /تأیید ایمیل حساب/);

  assert.match(delivery, /const logoUrl = `\$\{brandUrl\}\/icons\/ravaj\.svg`/);
  assert.doesNotMatch(delivery, /copy-code/);
  assert.doesNotMatch(delivery, />کپی کد<\/a>/);
  assert.match(delivery, /max-width:500px/);
  assert.match(delivery, /border:1px solid #ddd6fe/);
});
