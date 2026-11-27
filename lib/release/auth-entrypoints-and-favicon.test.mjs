import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(`../../${relative}`, import.meta.url), "utf8");

test("header keeps the designed modal while gated interactions use auth2", () => {
  const header = read("components/layout/Header.tsx");
  const auth2Page = read("app/auth2/page.tsx");
  const interactions = read("lib/hooks/useEntityInteraction.ts");

  assert.match(header, /const AuthModal = dynamic\(\(\) => import\("@\/components\/auth\/AuthModal"\), \{ ssr: false \}\)/);
  assert.match(header, /authModalHasOpened \? <AuthModal/);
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

test("PWA uses official transparent PNGs and an opaque white maskable icon", () => {
  const layout = read("app/layout.tsx");
  const manifest = read("app/manifest.ts");
  const cleanup = read("scripts/remove-generated-brand-icons.mjs");
  const build = read("scripts/vercel-build.mjs");
  const generator = read("scripts/prepare-pwa-icons.mjs");

  assert.doesNotMatch(layout, /icons:\s*\{/);
  assert.match(layout, /themeColor: "#ffffff"/);
  assert.equal(existsSync(new URL("../../app/icon.ico", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../app/icon.png", import.meta.url)), false);
  assert.equal(existsSync(new URL("../../app/apple-icon.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/images/brand/pwa-512.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../app/api/pwa-icon/[size]/route.ts", import.meta.url)), false);

  assert.match(manifest, /src: "\/icons\/rawag-pwa-192\.png"[\s\S]*?type: "image\/png"[\s\S]*?purpose: "any"/);
  assert.match(manifest, /src: "\/icons\/rawag-pwa-512\.png"[\s\S]*?type: "image\/png"[\s\S]*?purpose: "any"/);
  assert.match(manifest, /src: "\/icons\/rawag-pwa-maskable-512\.png"[\s\S]*?type: "image\/png"[\s\S]*?purpose: "maskable"/);
  assert.match(manifest, /theme_color: "#ffffff"/);
  assert.equal((manifest.match(/purpose: "any"/g) ?? []).length, 2);
  assert.equal((manifest.match(/purpose: "maskable"/g) ?? []).length, 1);
  assert.doesNotMatch(manifest, /\.webp|\.svg|\/api\/pwa-icon/);

  assert.match(generator, /rawag-pwa-\$\{size\}\.png/);
  assert.match(generator, /rawag-pwa-maskable-512\.png/);
  assert.match(generator, /app\/apple-icon\.png/);
  assert.match(generator, /corner\[3\] !== 0/);
  assert.match(generator, /background: "#ffffff"/);
  assert.match(build, /scripts\/prepare-pwa-icons\.mjs/);

  for (const [icon, size] of [
    ["rawag-pwa-192.png", 192],
    ["rawag-pwa-512.png", 512],
    ["rawag-pwa-maskable-512.png", 512],
  ]) {
    const bytes = readFileSync(new URL("../../public/icons/" + icon, import.meta.url));
    assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", icon);
    assert.equal(bytes.readUInt32BE(16), size, icon);
    assert.equal(bytes.readUInt32BE(20), size, icon);
  }

  const apple = readFileSync(new URL("../../app/apple-icon.png", import.meta.url));
  assert.equal(apple.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(apple.readUInt32BE(16), 180);
  assert.equal(apple.readUInt32BE(20), 180);

  assert.match(cleanup, /"app\/api\/pwa-icon\/\[size\]\/route\.ts"/);
  assert.match(cleanup, /"public\/icons\/pwa-192\.png"/);
  assert.match(cleanup, /"public\/icons\/pwa-512\.png"/);
  assert.doesNotMatch(cleanup, /"app\/icon\.ico"/);
  assert.doesNotMatch(cleanup, /"app\/apple-icon\.png"/);
  assert.doesNotMatch(cleanup, /sharp\(|\.resize\(|toBuffer\(|writeFile(?:Sync)?\(/);

  for (const conflictingPath of [
    "app/favicon.ico",
    "app/favicon.svg",
    "app/icon.png",
    "app/icon1.png",
    "app/api/pwa-icon/[size]/route.ts",
    "public/icons/pwa-192.png",
    "public/icons/pwa-512.png",
  ]) {
    assert.equal(
      existsSync(new URL("../../" + conflictingPath, import.meta.url)),
      false,
      "Conflicting icon file must stay deleted after build cleanup: " + conflictingPath,
    );
  }
});

test("account email verification stays alive across browser tab switches but resets after navigation", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const requestRoute = read("app/api/auth/email/request/route.ts");
  const delivery = read("lib/auth/delivery.ts");

  assert.match(account, /function EmailVerificationModal/);
  assert.match(account, /const \[emailModalOpen, setEmailModalOpen\]/);
  assert.match(account, /initializedEmailUserRef/);
  assert.match(account, /وضعیت OTP فقط تا وقتی همین پنل mount است نگه داشته می‌شود/);
  assert.doesNotMatch(account, /readPendingEmailVerification|savePendingEmailVerification|rawag:account-email-verification|sessionStorage/);
  assert.match(account, /autoComplete="one-time-code"/);
  assert.match(requestRoute, /deliverAccountEmailVerification\(email, code, expiresIn\)/);
  assert.match(delivery, /کد تأیید ایمیل شما در رواج/);
});

test("every email code entrypoint restores its pending verification step", () => {
  const helper = read("lib/auth/client-email-code-session.ts");
  const auth = read("components/auth/AuthFlowClient.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const modal = read("components/auth/AuthModal.tsx");
  const admin = read("app/system/admin-entry/AdminLoginForm.tsx");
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

  assert.match(account, /function EmailVerificationModal/);
  assert.match(account, /setEmailModalOpen\(true\)/);
  assert.doesNotMatch(account, /readPendingEmailVerification|savePendingEmailVerification|sessionStorage/);
});


test("account email form accepts localized OTP digits and email template stays minimal", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const delivery = read("lib/auth/delivery.ts");

  assert.match(account, /function EmailAccountField/);
  assert.match(account, /function EmailVerificationModal/);
  assert.match(account, /max-w-\[460px\]/);
  assert.match(account, /toEnglishDigits\(value\)\.replace\(\/\\D\/g, ""\)\.slice\(0, 5\)/);
  assert.match(account, /code: normalizedCode/);

  const auth = read("components/auth/AuthFlowClient.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const admin = read("app/system/admin-entry/AdminLoginForm.tsx");
  const otpInput = read("components/auth/otp-input.ts");
  assert.match(otpInput, /toEnglishDigits\(value\)\.replace\(\/\\D\/g, ""\)\.slice\(0, current\.length\)/);
  assert.match(auth, /applyOtpInput\(code, index, value\)/);
  assert.match(auth2, /applyOtpInput\(code, index, value\)/);
  assert.match(auth2, /onChange=\{\(event\) => applyOtpDigits\(index, event\.target\.value\)\}/);
  assert.match(admin, /toEnglishDigits\(e\.target\.value\)\.replace\(\/\\D\/g, ""\)/);
  assert.doesNotMatch(account, /bg-gradient-to-l from-violet-700 via-violet-600 to-fuchsia-600/);
  assert.doesNotMatch(account, /تأیید ایمیل حساب/);

  assert.doesNotMatch(delivery, /copy-code/);
  assert.doesNotMatch(delivery, />کپی کد<\/a>/);
  assert.doesNotMatch(delivery, /<img/);
  assert.doesNotMatch(delivery, /@font-face|VazirmatnEmail|\/font\//);
  assert.match(delivery, /font-family: Tahoma/);
  assert.match(delivery, /max-width:520px/);
  assert.match(delivery, /background:#f7f7f9/);
  assert.match(delivery, /brandedEmailSender/);
  assert.match(delivery, /`رواج <\$\{address\}>`/);
});

test("verified email linking uses clear user messages and avoids false failures", () => {
  const requestRoute = read("app/api/auth/email/request/route.ts");
  const route = read("app/api/auth/email/verify/route.ts");
  const merge = read("lib/auth/account-merge.ts");
  const otp = read("lib/auth/otp.ts");
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const schemaRepair = read("lib/auth/account-link-schema.ts");
  const repairMigration = read("prisma/migrations/20260715113000_repair_account_link_schema/migration.sql");
  const gatewayRepairMigration = read("prisma/migrations/20260715190000_repair_payment_gateway_access_schema/migration.sql");

  assert.match(route, /کد درست بود/);
  assert.match(route, /requestId/);
  assert.match(route, /linkedUser\?\.email === email/);
  assert.match(route, /ACCOUNT_LINK_RETRY/);
  assert.match(route, /ACCOUNT_LINK_SCHEMA/);
  assert.match(route, /ثبت ایمیل انجام نشد/);
  assert.match(route, /ذخیره ایمیل با مشکل روبه‌رو شد/);
  assert.doesNotMatch(route, /migration مربوط به درگاه‌های پرداخت/);
  assert.doesNotMatch(route, /دیتابیس Production/);
  assert.doesNotMatch(route, /اطلاعات یکتا/);
  assert.doesNotMatch(route, /پایگاه داده در همان لحظه/);
  assert.doesNotMatch(requestRoute, /RESEND_API_KEY|EMAIL_OTP_FROM|Production/);
  assert.match(requestRoute, /ارسال کد در دسترس نیست/);
  assert.match(requestRoute, /EMAIL_DELIVERY_FAILED/);
  assert.match(route, /suggestion/);
  assert.match(route, /reason/);
  assert.match(route, /ensureAccountLinkSchema\(\)/);
  assert.match(route, /repairedSchema: true/);
  assert.match(schemaRepair, /ADD COLUMN IF NOT EXISTS "emailVerifiedAt"/);
  assert.match(schemaRepair, /pg_advisory_xact_lock/);
  assert.match(repairMigration, /ADD COLUMN IF NOT EXISTS "mergedIntoUserId"/);
  assert.match(repairMigration, /CREATE INDEX IF NOT EXISTS "users_mergedIntoUserId_idx"/);
  assert.match(gatewayRepairMigration, /CREATE TABLE IF NOT EXISTS "payment_gateway_access"/);
  assert.match(gatewayRepairMigration, /ADD COLUMN IF NOT EXISTS "gatewayId"/);
  assert.match(gatewayRepairMigration, /ON CONFLICT \("key"\) DO NOTHING/);
  assert.match(route, /verifyOtp\(identity, code\.code, \{ consume: false \}\)/);
  assert.match(route, /await deleteOtp\(identity\)/);
  assert.match(otp, /options\?: \{ consume\?: boolean \}/);
  assert.match(otp, /ARGV\[4\] == '1'/);
  assert.match(merge, /timeout: 30_000/);
  assert.match(merge, /Promise\.allSettled\(cleanupTasks\)/);
  assert.match(account, /emailFeedbackFromPayload/);
  assert.match(account, /typeof data\.title === "string"/);
  assert.match(account, /typeof data\.suggestion === "string"/);
  assert.match(account, /شناسه پیگیری/);
  assert.doesNotMatch(account, /کد صحیح بود؛ اتصال کامل نشد/);
  assert.doesNotMatch(account, /ایمیل برای بازیابی حساب و دریافت پیام‌های مهم استفاده می‌شود/);
});


test("account location uses dependent province and city selects for all Iran provinces", () => {
  const account = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const selector = read("components/forms/BeautifulLocationSelect.tsx");
  const locations = read("lib/iran-locations.ts");
  const provinceEntries = locations.match(/^  "[^"]+": \[/gm) ?? [];

  assert.equal(provinceEntries.length, 31);
  assert.match(account, /import \{ BeautifulLocationSelect \} from "@\/components\/forms\/BeautifulLocationSelect"/);
  assert.match(account, /options=\{IRAN_PROVINCES\}/);
  assert.match(account, /citiesForProvince\(form\.province\)/);
  assert.match(account, /ابتدا استان را انتخاب کن/);
  assert.match(account, /formatIranLocation\(form\.province, form\.city\)/);
  assert.doesNotMatch(account, /function BeautifulLocationSelect/);
  assert.doesNotMatch(account, /<select/);

  assert.match(selector, /createPortal\(/);
  assert.match(selector, /maxHeight: popoverPosition\.maxHeight/);
  assert.match(selector, /جست‌وجوی \$\{label\}/);
  assert.match(selector, /gap-1\.5 overflow-y-auto/);
  assert.doesNotMatch(selector, /<select/);
});

test("dashboard refresh cannot stay blocked by hanging startup requests", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");
  const overview = read("components/dashboard/DashboardOverview.tsx");
  const currentUser = read("lib/hooks/useCurrentUser.ts");
  const requestHelper = read("lib/dashboard/client-request.ts");

  assert.match(dashboard, /fetchDashboardJson<\{ badges/);
  assert.match(overview, /fetchDashboardJson<OverviewPayload>/);
  assert.match(dashboard, /useDashboardResourceState\("\/api\/me\/shortcuts"/);
  assert.match(dashboard, /fetchDashboardJson<\{ notifications/);
  assert.match(requestHelper, /AbortController/);
  assert.match(requestHelper, /timeoutMs \?\? 10_000/);
  assert.match(requestHelper, /pendingDashboardRequests/);
  assert.match(currentUser, /CURRENT_USER_TIMEOUT_MS = 10_000/);
  assert.match(currentUser, /retainBrowserObservers/);
  assert.match(currentUser, /AUTOMATIC_REFRESH_GAP_MS/);
  assert.doesNotMatch(currentUser, /window\.addEventListener\("focus", refreshFromServer\)/);
});


test("dashboard reads the requested view before rendering client panels", () => {
  const page = read("app/(dashboard)/me/page.tsx");
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.doesNotMatch(page, /^"use client";/);
  assert.match(page, /await searchParams/);
  assert.match(page, /initialView=\{initialView\}/);
  assert.match(page, /initialSourceNeedSlug=\{initialSourceNeedSlug\}/);
  assert.match(dashboard, /initialView\?: string \| null/);
  assert.match(dashboard, /function resolveDashboardView\(value: string \| null \| undefined\): DashboardView/);
  assert.match(dashboard, /return isDashboardView\(normalizedValue\) \? normalizedValue : "for-me"/);
  assert.match(dashboard, /useState<DashboardView>\(\(\) => resolveDashboardView\(initialView\)\)/);
  assert.doesNotMatch(dashboard, /useState<DashboardView>\("for-me"\)/);
  assert.doesNotMatch(dashboard, /scheduleEffectTask\(syncFromUrl\)/);
  assert.doesNotMatch(dashboard, /\n\s*syncFromUrl\(\);\n/);
  assert.match(dashboard, /window\.addEventListener\("popstate", syncFromUrl\)/);
});

test("needs initial request updates state only from async completion callbacks", () => {
  const dashboard = read("app/(dashboard)/me/MeDashboardClient.tsx");

  assert.match(dashboard, /useDashboardResourceState\("\/api\/me\/needs"/);
  assert.doesNotMatch(dashboard, /useEffect\(\(\) => \{\s*void loadNeeds\(\)/);
  assert.doesNotMatch(dashboard, /useEffect\(\(\) => \{\s*loadNeeds\(\)/);
});
