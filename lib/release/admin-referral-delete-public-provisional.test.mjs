import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const read = (filename) => fs.readFile(path.join(process.cwd(), filename), "utf8");

test("admins can create account-independent classic referral links but original codes stay protected", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const service = await read("lib/auth/referral-links.ts");
  const client = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /const nativeCode = owner \? await ensureReferralCode\(owner\.id\) : null/);
  assert.match(api, /if \(!manualCode && !owner\)/);
  assert.match(api, /ownerUserId: owner\?\.id \?\? null/);
  assert.match(service, /kind === "standard" \? "standard" : "custom"/);
  assert.doesNotMatch(service, /if \(kind === "standard" && !input\.ownerUserId\)/);
  assert.match(client, /if \(\(!ownerUserId && !code\.trim\(\)\) \|\| working\) return/);
  assert.match(client, /"ساخت لینک عمومی استاندارد"/);
  assert.match(client, /پاداش دعوت به هیچ حسابی تعلق نمی‌گیرد/);
});

test("admin only may delete custom aliases with confirmation and an audit; code remains reserved", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const service = await read("lib/auth/referral-links.ts");
  const client = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /export async function DELETE\(request: Request\)/);
  assert.match(api, /if \(!canWrite\(session\)\)/);
  assert.match(api, /await deleteReferralLink\(code\)/);
  assert.match(api, /actionType: "referral_link_delete"/);
  assert.match(service, /export async function deleteReferralLink\(code: string\)/);
  assert.match(service, /data: \{ status: "deleted" \}/);
  assert.match(service, /status: \{ not: "deleted" \}/);
  assert.match(service, /row && row\.status !== "deleted"/);
  assert.match(service, /referralAliasExists\(code\)/);
  assert.match(client, /aria-modal="true"/);
  assert.match(client, /setDeleteTarget\(link\)/);
  assert.match(client, /await send\("DELETE", \{ code: target\.code \}\)/);
});

test("admin users with no contact become provisional automatically in UI and server", async () => {
  const client = await read("app/admin/_components/UserAdminClient.tsx");
  const store = await read("lib/admin/store.ts");
  const provisional = await read("lib/admin/provisional-owners.ts");
  assert.doesNotMatch(client, /برای ساخت کاربر، حداقل یک موبایل یا ایمیل معتبر وارد کنید/);
  assert.match(client, /provisionedByAdmin: isEdit \? form\.provisionedByAdmin : form\.provisionedByAdmin \|\| \(!form\.phone\.trim\(\) && !form\.email\.trim\(\)\)/);
  assert.match(store, /body\.provisionedByAdmin === true \|\| \(!cleanStr\(body\.phone\) && !cleanStr\(body\.email\)\)/);
  assert.match(provisional, /phone: data\.phone/);
  assert.match(provisional, /email: data\.email/);
  assert.match(provisional, /claimStatus: "unclaimed"/);
  assert.match(client, /پروفایل موقتِ بدون امکان ورود به طور خودکار ساخته می‌شود/);
});
