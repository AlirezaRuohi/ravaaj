import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const read = (filename) => fs.readFile(path.join(process.cwd(), filename), "utf8");

test("admin can create anonymous standard links while preserving native referral codes", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const editor = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /const nativeCode = owner \? await ensureReferralCode\(owner\.id\) : null/);
  assert.match(api, /if \(!manualCode && !owner\)/);
  assert.match(api, /ownerUserId: owner\?\.id \?\? null/);
  assert.match(editor, /!code\.trim\(\) && !ownerUserId/);
  assert.match(editor, /async function createStandard/);
});

test("authorized administrators archive aliases while preserving referral history and audit records", async () => {
  const api = await read("app/api/admin/referral-links/route.ts");
  const service = await read("lib/auth/referral-links.ts");
  const editor = await read("components/referrals/ReferralLinkDesigner.tsx");
  assert.match(api, /export async function DELETE\(request: Request\)/);
  assert.match(api, /if \(!canWrite\(session\)\)/);
  assert.match(api, /stageDeletion\("referralLinks", code\.trim\(\)/);
  assert.doesNotMatch(api, /deleteReferralLink\(code\)/);
  assert.match(api, /حذف لینک دعوت از فهرست فعال توسط ادمین/);
  assert.match(service, /export async function deleteReferralLink\(code: string\)/);
  assert.match(service, /data: \{ status: "deleted" \}/);
  assert.doesNotMatch(service, /referralLinkVisit\.deleteMany|referralLinkSignup\.deleteMany/);
  const archive = await read("lib/admin/deletion-archive-extended.ts");
  assert.match(archive, /await audit\(actor, "admin_deletion_archived"/);
  assert.match(editor, /aria-modal="true"/);
  assert.match(editor, /setDeleteTarget\(link\)/);
  assert.match(editor, /await send\("DELETE", \{ code: deleteTarget\.code \}\)/);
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
