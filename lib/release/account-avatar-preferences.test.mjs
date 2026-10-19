import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const read = (path) => readFileSync(resolve(root, path), "utf8");

test("ready avatars save canonical ids and use the supplied ravaj2 asset", () => {
  const avatars = read("lib/avatars.ts");
  const profile = read("app/api/auth/profile/route.ts");
  const avatarView = read("components/UserAvatar.tsx");

  assert.match(avatars, /id: "ravaj2"/);
  assert.match(avatars, /image: "\/icons\/ravaj2\.svg"/);
  assert.match(avatars, /ravag2: "ravaj2"/);
  assert.match(profile, /normalizeReadyAvatarId\(avatar\)/);
  assert.match(profile, /data\.avatar = readyAvatarId/);
  assert.match(avatarView, /avatarById\("ravaj"\)/);
});

test("account security and notification controls persist and affect real behavior", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const notificationCenter = read("app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
  const notificationSettings = read("components/notifications/NotificationSettingsV2Panel.tsx");
  const settingsRoute = read("app/api/me/notification-settings/route.ts");
  const otpRoute = read("app/api/auth/verify-otp/route.ts");
  const notifications = read("lib/data/notifications.ts");
  const notificationEvents = read("lib/notifications/events.ts");
  const notificationWorker = read("lib/notifications/worker.ts");
  const digest = read("lib/data/weekly-user-digest.ts");
  const maintenance = read("lib/maintenance/daily-maintenance.ts");

  assert.doesNotMatch(panel, /NotificationSettingsV2Panel/);
  assert.match(notificationCenter, /<NotificationSettingsV2Panel \/>/);
  assert.match(notificationSettings, /scope === "admin" \? "\/api\/admin\/notification-settings" : "\/api\/me\/notification-settings"/);
  assert.match(notificationSettings, /fetch\(endpoint,/);
  assert.match(notificationSettings, /body: JSON\.stringify\(\{ etag: previous\.etag, patch \}\)/);
  assert.match(notificationSettings, /applyAuthoritative\(previous\)/);
  assert.match(notificationSettings, /confirmedRef/);
  assert.match(notificationSettings, /inFlightRef/);
  assert.match(notificationSettings, /role="switch"/);
  assert.match(notificationSettings, /aria-checked=\{checked\}/);
  assert.match(panel, /\/api\/me\/creator-verification/);
  assert.match(panel, /\/api\/me\/security\/sessions/);
  assert.doesNotMatch(panel, /title="تأیید دومرحله‌ای"/);
  assert.match(settingsRoute, /mergeNotificationPreferenceSettings/);
  assert.match(settingsRoute, /upsertNotificationPreference/);
  assert.match(settingsRoute, /expectedEtag/);
  assert.match(settingsRoute, /VERIFIED_EMAIL_REQUIRED/);
  assert.doesNotMatch(settingsRoute, /TWO_FACTOR_NOT_AVAILABLE/);
  assert.doesNotMatch(settingsRoute, /next\.twoFactor/);
  assert.doesNotMatch(read("lib/account/preferences.ts"), /twoFactor/);
  assert.doesNotMatch(read("app/admin/_components/UserAdminClient.tsx"), /twoFactorEnabled|ورود دومرحله‌ای/);
  assert.match(otpRoute, /verifyOtp\(/);
  assert.match(otpRoute, /createSession\(user\.id/);
  assert.doesNotMatch(otpRoute, /twoFactor|mfaEnabled/);
  assert.match(notifications, /emitNotificationEvent/);
  assert.match(notificationEvents, /notification\.dispatch/);
  assert.match(notificationWorker, /notificationPreferenceAllows/);
  assert.match(notificationWorker, /sendUserAlertEmail/);
  assert.match(notificationWorker, /preference_disabled/);
  assert.match(notificationWorker, /channel_disabled/);
  assert.match(digest, /type: "weekly_digest"/);
  assert.match(maintenance, /maintenance\.weekly-user-digest/);
});

test("campaign review submission is allowed before verification, but publishing requires a verified creator", () => {
  const verification = read("app/api/me/creator-verification/route.ts");
  const campaigns = read("app/api/campaigns/route.ts");
  const publication = read("lib/campaign-publication.ts");
  const creation = read("lib/data/campaigns.ts");

  assert.match(verification, /tx\.creator\.upsert/);
  assert.match(verification, /verification: "pending"/);
  assert.doesNotMatch(campaigns, /CREATOR_VERIFICATION_REQUIRED|creatorVerified/);
  assert.match(campaigns, /resolveContentWorkspaceForUser\(user\.id, body\.ownerWorkspaceId\)/);
  assert.match(creation, /status: ReviewStatus\.pending_review/);
  assert.match(creation, /paymentEnabled: false/);
  assert.match(publication, /CREATOR_VERIFICATION_REQUIRED/);
  assert.match(publication, /creatorVerification\?\.verification === "verified"/);
  assert.match(publication, /const paymentEnabled = settlementVerified && paymentPreference/);
});

test("avatar selection is only persisted after the explicit save button", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");

  assert.match(panel, /const \[draftAvatarId, setDraftAvatarId\] = useState\(selectedAvatarId\)/);
  assert.match(panel, /const \[draftUploadedAvatar, setDraftUploadedAvatar\] = useState\(uploadedAvatar\)/);
  assert.match(panel, /const saved = await onSaveAvatar\(selectedAvatar\)/);
  assert.match(panel, />\s*\{saveBusy \? "در حال ذخیره…" : "ذخیره آواتار"\}\s*</);
  assert.match(panel, /body: JSON\.stringify\(\{ avatar: avatarValue \}\)/);
  assert.doesNotMatch(panel, /onClick=\{\(\) => void onSelectAvatar\(value\)\}/);
  assert.doesNotMatch(panel, /void saveProfile\(\{ avatar:/);
});

test("creator verification never submits while required account fields are missing", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");

  assert.doesNotMatch(panel, /تا زمانی که «ذخیره آواتار» را نزنی/);
  assert.match(panel, /function handleCreatorVerificationAction\(\)/);
  assert.match(panel, /if \(missing\.includes\("تأیید ایمیل"\)\)/);
  assert.match(panel, /profileSectionRef\.current\?\.scrollIntoView/);
  assert.match(panel, /if \(creatorVerificationBusy \|\| creatorVerification\.missing\.length\) return;/);
  assert.match(panel, /onAction=\{handleCreatorVerificationAction\}/);
});


test("account phone can only be enrolled through OTP challenge and verified server linking", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  const field = read("app/(dashboard)/me/_components/AccountPhoneField.tsx");
  const request = read("app/api/auth/phone/request/route.ts");
  const verify = read("app/api/auth/phone/verify/route.ts");
  const profile = read("app/api/auth/profile/route.ts");

  assert.match(panel, /<AccountPhoneField/);
  assert.match(panel, /verified=\{Boolean\(user\?\.phoneVerifiedAt\)\}/);
  assert.match(panel, /onVerified=\{refresh\}/);
  assert.doesNotMatch(panel, /function AccountSettingsField\(/);
  assert.match(field, /fetch\("\/api\/auth\/phone\/request"/);
  assert.match(field, /fetch\("\/api\/auth\/phone\/verify"/);
  assert.match(field, /validatePhone\(phoneDraft\)/);
  assert.match(field, /validateOtpCode\(codeDraft\)/);
  assert.match(field, /resendAfter/);
  assert.match(field, /expiresIn/);
  assert.match(field, /resendSeconds > 0/);
  assert.match(field, /!response\.ok \|\| !data\.ok/);
  assert.match(field, /data\.requiresSupport/);
  assert.match(field, /await Promise\.resolve\(onVerified\(\)\)/);
  assert.match(request, /getSessionUserId\(\)/);
  assert.match(request, /issueOtpChallenge\(/);
  assert.match(request, /consumeRateLimit\(/);
  assert.match(verify, /verifyOtp\(/);
  assert.match(verify, /linkVerifiedPhone\(userId, phoneResult\.phone\)/);
  assert.match(verify, /AccountMergeConflictError/);
  assert.doesNotMatch(profile, /data\.phone\s*=/);
});

test("account settings name the general address without implying shipping", () => {
  const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
  assert.match(panel, />نشانی<\/span>/);
  assert.match(panel, /description: "اطلاعات حساب و نشانی"/);
  assert.doesNotMatch(panel, /نشانی ارسال/);
  assert.match(panel, /address: form\.address/);
});
