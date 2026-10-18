import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("normal members keep their old ?ref invitation link and cannot design custom invitations", async () => {
  const dashboard = await read("app/(dashboard)/me/MeDashboardClient.tsx");
  const invite = await read("app/api/me/referrals/invite/route.ts");
  const overview = await read("lib/auth/referrals.ts");
  assert.match(dashboard, /const referralLink = data\?\.code \? `https:\/\/rawag\.ir\/\?ref=\$\{encodeURIComponent\(data\.code\)\}` : ""/);
  assert.doesNotMatch(dashboard, /<ReferralLinkDesigner/);
  assert.doesNotMatch(dashboard, /primaryCode: string/);
  assert.doesNotMatch(overview, /primaryCode: string/);
  assert.match(invite, /const referralLink = `\$\{publicSiteUrl\(\)\}\/\?ref=\$\{encodeURIComponent\(referralCode\)\}`/);
  await assert.rejects(read("app/api/me/referrals/links/route.ts"), /ENOENT/);
});

test("admin can choose a native code or create a custom classic code without overwriting the original", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const helper = await read("lib/auth/referral-links.ts");
  const editor = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /if \(input\.action === "standard"\)/);
  assert.match(api, /const nativeCode = owner \? await ensureReferralCode\(owner\.id\) : null/);
  assert.match(api, /const manualCode = typeof input\.code === "string"/);
  assert.match(api, /manualCode\.toUpperCase\(\) === nativeCode\.toUpperCase\(\)/);
  assert.match(api, /kind: "standard"/);
  assert.match(api, /standardLink: `https:\/\/rawag\.ir\/\?ref=\$\{encodeURIComponent\(result\.link\.code\)\}`/);
  assert.match(helper, /if \(conflict \|\| await referralAliasExists\(code\)\)/);
  assert.match(helper, /kind: data\.kind === "standard" \? "standard" : "custom"/);
  assert.match(helper, /kind: current\.kind/);
  assert.match(editor, /async function createStandard\(\)/);
  assert.match(editor, /code: code\.trim\(\)/);
  assert.match(editor, /"لینک استاندارد"/);
  assert.match(editor, /"دعوت‌نامه اختصاصی"/);
  assert.match(editor, /"لینک‌های ساخته‌شده"/);
});

test("branded invitation is administered only by authorized admins and old records remain compatible", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const helper = await read("lib/auth/referral-links.ts");
  const page = await read("app/admin/referral-links/page.tsx");
  const designer = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /const session = await getAdminSession\(\)/);
  assert.match(api, /if \(!canWrite\(session\)\)/);
  assert.match(api, /await writeAdminAudit/);
  assert.match(helper, /createdBy: "admin";/);
  assert.match(helper, /actorIsAdmin: true;/);
  assert.match(page, /<ReferralLinkDesigner mode="admin"/);
  assert.match(designer, /mode: "admin"/);
  assert.match(designer, /\/api\/admin\/referral-links/);
  assert.match(helper, /kind: data\.kind === "standard" \? "standard" : "custom"/);
  assert.match(designer, /link\.kind === "standard" \? classicUrl\(link\.code\) : landingUrl\(link\.code\)/);
  assert.match(api, /ownerName: link\.ownerUserId \? names\.get\(link\.ownerUserId\)/);
});

test("all saved invitation links preserve referral attribution on client and full-page navigation", async () => {
  const proxy = await read("proxy.ts");
  const capture = await read("components/ReferralCapture.tsx");
  const layout = await read("app/layout.tsx");
  const landing = await read("app/invite/[code]/page.tsx");
  const referrals = await read("lib/auth/referrals.ts");
  assert.match(proxy, /response\.cookies\.set\("ravaj_ref", incomingCode/);
  assert.match(proxy, /httpOnly: true/);
  assert.match(capture, /useSearchParams\(\)/);
  assert.match(capture, /\[searchParams\]/);
  assert.match(layout, /<Suspense fallback=\{null\}><ReferralCapture \/><\/Suspense>/);
  assert.match(landing, /<a\s+href=\{\`\/\?ref=\$\{encodeURIComponent\(link\.code\)\}\`\}/);
  assert.match(referrals, /await resolveReferralOwner\(clean\)/);
  assert.match(referrals, /idempotencyKey: `referral-reward:/);
  assert.match(landing, /robots: \{ index: false, follow: false \}/);
});
