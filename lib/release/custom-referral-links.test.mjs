import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("normal members preserve their original referral links and cannot access admin creation", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const invite = await read("app/api/me/referrals/invite/route.ts");
  assert.match(dashboard, /const referralLink = data\?\.code \? `\$\{getPublicSiteUrl\(\)\}\/\?ref=/);
  assert.doesNotMatch(dashboard, /https:\/\/(?:www\.)?rawag\.ir/);
  assert.doesNotMatch(dashboard, /<ReferralLinkDesigner/);
  assert.match(invite, /const referralLink = `\$\{getPublicSiteUrl\(\)\}\/\?ref=/);
});

test("admin supports account-independent standard links and a new personal invitation tab", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const editor = await read("components/referrals/ReferralLinkDesigner.tsx");
  const personal = await read("app/admin/personal-invitations/PersonalInvitationsClient.tsx");
  assert.match(api, /if \(input\.action === "standard"\)/);
  assert.match(api, /const nativeCode = owner \? await ensureReferralCode\(owner\.id\) : null/);
  assert.match(api, /kind: "standard"/);
  assert.match(api, /standardLink: `\$\{getPublicSiteUrl\(\)\}\/\?ref=/);
  assert.match(editor, /const linkUrl = \(code: string\) => `\$\{getPublicSiteUrl\(\)\}\/\?ref=/);
  assert.match(personal, /const inviteUrl = \(token: string\) => `\$\{getPublicSiteUrl\(\)\}\/personal-invitation\//);
  assert.doesNotMatch(personal, /https:\/\/(?:www\.)?rawag\.ir/);
  assert.match(editor, /<PersonalInvitationsClient embedded \/>/);
  assert.match(editor, /"لینک استاندارد"/);
  assert.match(editor, /"دعوت‌نامه اختصاصی"/);
  assert.match(editor, /"لینک‌ها و آمار"/);
  assert.doesNotMatch(editor, /createBranded/);
  assert.doesNotMatch(editor, /const THEMES/);
  assert.match(api, /status: 410/);
});

test("old custom invitation data is retired through a targeted migration", async () => {
  const sql = await read("prisma/migrations/20261020003000_referral_link_analytics_and_retire_old_custom/migration.sql");
  assert.match(sql, /DELETE FROM "admin_records"/);
  assert.match(sql, /"entity" = 'referralAliases'/);
  assert.match(sql, /"data"->>'kind'/);
  assert.match(sql, /= 'custom'/);
  assert.match(sql, /CREATE TABLE "referral_link_visits"/);
  assert.match(sql, /CREATE TABLE "referral_link_signups"/);
});

test("new referral metrics count verified registrations and visits without breaking native attribution", async () => {
  const visitor = await read("app/api/referrals/visit/route.ts");
  const signup = await read("app/api/auth/verify-otp/route.ts");
  const capture = await read("components/ReferralCapture.tsx");
  const service = await read("lib/auth/referral-analytics.ts");
  const referrals = await read("lib/auth/referrals.ts");
  assert.match(capture, /fetch\("\/api\/referrals\/visit"/);
  assert.match(visitor, /recordReferralVisit\(code, visitor\)/);
  assert.match(signup, /recordReferralSignup\(ref, user\.id\)/);
  assert.match(service, /prisma\.referralLinkVisit\.upsert/);
  assert.match(service, /prisma\.referralLinkSignup\.upsert/);
  assert.match(referrals, /await resolveReferralOwner\(clean\)/);
  assert.match(referrals, /idempotencyKey: `referral-reward:/);
});

test("new personal invitations are admin-managed, cancellable and removable", async () => {
  const admin = await read("app/api/admin/personal-invitations/route.ts");
  const page = await read("app/personal-invitation/[token]/page.tsx");
  const form = await read("app/admin/personal-invitations/PersonalInvitationsClient.tsx");
  assert.match(admin, /export async function DELETE\(request: Request\)/);
  assert.match(admin, /tx\.adminRecord\.delete/);
  assert.match(admin, /appendAdminAudit/);
  assert.match(form, /setDeleteTarget\(item\)/);
  assert.match(form, /<InvitationBanner /);
  assert.match(page, /<Package className/);
  assert.doesNotMatch(page, /<Sparkles className/);
  assert.match(page, /getPublicPersonalInvitation/);
  assert.match(page, /getPublicSiteUrl\(\)/);
  assert.doesNotMatch(page, /https:\/\/(?:www\.)?rawag\.ir/);
});


test("site metadata and referral email use the canonical Ravaaj origin", async () => {
  const paths = ["app/layout.tsx", "app/robots.ts", "app/sitemap.ts", "lib/communications/referral-invite.ts"];
  for (const path of paths) {
    const source = await read(path);
    assert.match(source, /getPublicSiteUrl\(\)/, path);
    assert.doesNotMatch(source, /https:\/\/(?:www\.)?rawag\.ir/, path);
  }
  const env = await read(".env.example");
  assert.match(env, /NEXT_PUBLIC_SITE_URL="https:\/\/www\.ravaaj\.ir"/);
  assert.match(env, /PRODUCTION_APP_URL="https:\/\/www\.ravaaj\.ir"/);
});
