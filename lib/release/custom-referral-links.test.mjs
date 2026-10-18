import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("aliases are unique, input-bound, rate limited and do not overwrite native referral codes", async () => {
  const helper = await read("lib/auth/referral-links.ts");
  const original = await read("lib/auth/referrals.ts");
  const user = await read("app/api/me/referrals/links/route.ts");
  assert.match(helper, /const ENTITY = "referralAliases"/);
  assert.match(helper, /\^\[A-Z\]\[A-Z0-9-\]\{3,15\}\$/);
  assert.match(helper, /prisma\.user\.findUnique\(\{ where: \{ referralCode: code \}/);
  assert.match(helper, /await referralAliasExists\(code\)/);
  assert.match(helper, /where: \{ entity_recordId: \{ entity: ENTITY, recordId: clean \} \}/);
  assert.match(helper, /ownerUserId: input\.ownerUserId/);
  assert.match(helper, /createdBy: input\.createdBy/);
  assert.match(original, /await resolveReferralOwner\(clean\)/);
  assert.match(original, /if \(!inviterId \|\| inviterId === newUserId\) return/);
  assert.match(original, /await referralAliasExists\(code\)/);
  assert.match(user, /const userId = await getSessionUserId\(\)/);
  assert.match(user, /ownerUserId: userId, createdBy: "user"/);
  assert.match(user, /consumeRateLimit/);
  assert.match(helper, /MAX_ACTIVE_USER_LINKS = 3/);
});

test("landing page is noindex and routes referral through native signup attribution", async () => {
  const page = await read("app/invite/[code]/page.tsx");
  const capture = await read("components/ReferralCapture.tsx");
  assert.match(page, /robots: \{ index: false, follow: false \}/);
  assert.match(page, /if \(!link\) notFound\(\)/);
  assert.match(page, /href=\{\`\/\?ref=\$\{encodeURIComponent\(link\.code\)\}\`\}/);
  assert.match(capture, /ravaj_ref=/);
});

test("user and admin dashboards share the invite designer, and admin actions are permission checked", async () => {
  const designer = await read("components/referrals/ReferralLinkDesigner.tsx");
  const userPanel = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const adminPage = await read("app/admin/referral-links/page.tsx");
  const adminApi = await read("app/api/admin/referral-links/route.ts");
  const adminLayout = await read("app/admin/layout.tsx");
  assert.match(designer, /ReferralLinkDesigner/);
  assert.match(designer, /"violet" \| "blue" \| "orange"/);
  assert.match(designer, /method: "POST" \| "PATCH"/);
  assert.match(userPanel, /<ReferralLinkDesigner/);
  assert.match(userPanel, /primaryCode: string/);
  assert.match(adminPage, /<ReferralLinkDesigner mode="admin"/);
  assert.match(adminApi, /getAdminSession\(\)/);
  assert.match(adminApi, /if \(!canWrite\(session\)\)/);
  assert.match(adminApi, /writeAdminAudit/);
  assert.match(adminLayout, /slug === "referral-links"/);
});

test("SMS keeps original referral code while email links use active custom landing when present", async () => {
  const invite = await read("app/api/me/referrals/invite/route.ts");
  assert.match(invite, /const referralCode = await ensureReferralCode\(userId\)/);
  assert.match(invite, /const preferredCode = aliases\.find\(\(alias\) => alias\.active\)\?\.code \?\? referralCode/);
  assert.match(invite, /sendReferralInviteSms\(\{[\s\S]*referralCode/);
  assert.match(invite, /\/invite\/\$\{encodeURIComponent\(preferredCode\.toLowerCase\(\)\)\}/);
});
