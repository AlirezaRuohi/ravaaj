import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const dashboard = fs.readFileSync("app/(dashboard)/me/MeDashboardClient.tsx", "utf8");
const route = fs.readFileSync("app/api/me/referrals/invite/route.ts", "utf8");
const delivery = fs.readFileSync("lib/communications/referral-invite.ts", "utf8");
const envExample = fs.readFileSync(".env.example", "utf8");

test("quick invite sends through the server instead of copying a prepared message", () => {
  assert.match(dashboard, /dashboardFetch\("\/api\/me\/referrals\/invite"/);
  assert.match(dashboard, /شماره موبایل یا ایمیل را وارد کن؛ دعوت مستقیماً/);
  assert.doesNotMatch(dashboard, /navigator\.share\(\{ title: "دعوت به رواج"/);
  assert.doesNotMatch(dashboard, /پیام دعوت کپی شد/);
});

test("referral invite detects email or phone and protects delivery from abuse", () => {
  assert.match(route, /validateAuthIdentity\(payload\?\.recipient\)/);
  assert.match(route, /referral-invite-user/);
  assert.match(route, /referral-invite-recipient/);
  assert.match(route, /این مخاطب قبلاً عضو رواج شده است/);
  assert.match(route, /sendReferralInviteEmail/);
  assert.match(route, /sendReferralInviteSms/);
});

test("referral SMS sends only the variable referral code for the configured provider template", () => {
  assert.match(delivery, /SMS_IR_INVITE_TEMPLATE_ID/);
  assert.match(delivery, /parameters: \[\{ name: "CODE", value: input\.referralCode \}\]/);
  assert.doesNotMatch(delivery, /SMS_IR_INVITE_LINK_PARAMETER/);
  assert.doesNotMatch(envExample, /SMS_IR_INVITE_LINK_PARAMETER/);
  assert.match(route, /referralCode,/);
});

test("referral email uses dedicated production sender configuration", () => {
  assert.match(delivery, /INVITE_EMAIL_FROM/);
  assert.match(delivery, /noreply|EMAIL_OTP_FROM/);
  assert.match(envExample, /SMS_IR_INVITE_TEMPLATE_ID=""/);
  assert.match(envExample, /INVITE_EMAIL_FROM=""/);
});
