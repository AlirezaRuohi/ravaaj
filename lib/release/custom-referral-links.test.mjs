import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("ordinary users retain only their original referral code, URL and quick-invite flow", async () => {
  const account = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const overview = await read("lib/auth/referrals.ts");
  const delivery = await read("app/api/me/referrals/invite/route.ts");
  assert.match(account, /const referralLink = data\?\.code \? `https:\/\/rawag\.ir\/\?ref=\$\{encodeURIComponent\(data\.code\)\}` : ""/);
  assert.doesNotMatch(account, /<ReferralLinkDesigner/);
  assert.doesNotMatch(account, /primaryCode: string/);
  assert.doesNotMatch(overview, /primaryCode: string/);
  assert.match(delivery, /const referralCode = await ensureReferralCode\(userId\)/);
  assert.match(delivery, /const referralLink = `\$\{publicSiteUrl\(\)\}\/\?ref=\$\{encodeURIComponent\(referralCode\)\}`/);
  assert.doesNotMatch(delivery, /listReferralLinks|preferredCode/);
  assert.match(delivery, /sendReferralInviteSms\(\{[\s\S]*referralCode/);
});

test("custom invitation editing has no ordinary member API and requires an admin principal", async () => {
  await assert.rejects(read("app/api/me/referrals/links/route.ts"), /ENOENT/);
  const helper = await read("lib/auth/referral-links.ts");
  const designer = await read("components/referrals/ReferralLinkDesigner.tsx");
  const adminApi = await read("app/api/admin/referral-links/route.ts");
  const layout = await read("app/admin/layout.tsx");
  assert.match(helper, /createdBy: "admin";/);
  assert.match(helper, /actorIsAdmin: true;/);
  assert.doesNotMatch(helper, /MAX_ACTIVE_USER_LINKS/);
  assert.match(designer, /mode: "admin";/);
  assert.match(designer, /const endpoint = "\/api\/admin\/referral-links"/);
  assert.match(adminApi, /const session = await getAdminSession\(\)/);
  assert.match(adminApi, /if \(!canWrite\(session\)\)/);
  assert.match(adminApi, /writeAdminAudit/);
  assert.match(layout, /slug === "referral-links"/);
});

test("admin can generate the classic referral link for a chosen user and design branded landing pages", async () => {
  const adminApi = await read("app/api/admin/referral-links/route.ts");
  const designer = await read("components/referrals/ReferralLinkDesigner.tsx");
  const adminPage = await read("app/admin/referral-links/page.tsx");
  assert.match(adminApi, /if \(input\.action === "standard"\)/);
  assert.match(adminApi, /if \(!ownerUserId \|\| ownerUserId\.length > 128\)/);
  assert.match(adminApi, /const owner = await prisma\.user\.findUnique/);
  assert.match(adminApi, /const code = await ensureReferralCode\(owner\.id\)/);
  assert.match(adminApi, /standardLink: `https:\/\/rawag\.ir\/\?ref=\$\{encodeURIComponent\(code\)\}`/);
  assert.match(adminApi, /const result = await createReferralLink/);
  assert.match(designer, /async function makeStandardInvite\(\)/);
  assert.match(designer, /"دریافت لینک استاندارد کاربر"/);
  assert.match(designer, /"ساخت لینک اختصاصی"/);
  assert.match(adminPage, /<ReferralLinkDesigner mode="admin"/);
});

test("branded invitation URLs and existing referral rewards continue to work unchanged", async () => {
  const landing = await read("app/invite/[code]/page.tsx");
  const original = await read("lib/auth/referrals.ts");
  const capture = await read("components/ReferralCapture.tsx");
  assert.match(landing, /robots: \{ index: false, follow: false \}/);
  assert.match(landing, /if \(!link\) notFound\(\)/);
  assert.match(landing, /href=\{\`\/\?ref=\$\{encodeURIComponent\(link\.code\)\}\`\}/);
  assert.match(original, /await resolveReferralOwner\(clean\)/);
  assert.match(original, /idempotencyKey: `referral-reward:/);
  assert.match(capture, /ravaj_ref=/);
});
