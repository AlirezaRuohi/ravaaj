import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("phase 3 publisher UX handles single and multiple identities explicitly", () => {
  const selector = read("components/identity/PublisherIdentitySelector.tsx");
  assert.match(selector, /items\.length === 1/);
  assert.match(selector, /رواج پلاس/);
  assert.match(selector, /رایگان/);
  assert.match(selector, /ویرایش نام و تصویر/);
  assert.match(selector, /PublisherReviewCard/);
});

test("all three create flows confirm the exact publisher before submission", () => {
  const product = read("components/creator/ProductSubmitForm.tsx");
  const need = read("components/needs/NeedSubmitForm.tsx");
  const campaign = read("components/creator/CampaignSubmitForm.tsx");

  for (const [name, source, label] of [
    ["product", product, "محصول"],
    ["need", need, "نیاز"],
    ["campaign", campaign, "همراهی"],
  ]) {
    assert.match(source, /onIdentityChange=\{setPublisherIdentity\}/, `${name} must retain the selected public identity`);
    assert.ok(source.includes(`contentLabel="${label}"`), `${name} must repeat the publisher in its final review`);
  }
});

test("identity rename slug change and ownership transfer are separate server actions", () => {
  const editor = read("components/identity/WorkspaceIdentityEditor.tsx");
  const workspaceRoute = read("app/api/me/workspaces/[id]/route.ts");
  const slugRoute = read("app/api/me/workspaces/[id]/slug/route.ts");
  const transferRoute = read("app/api/me/workspaces/ownership-transfer/route.ts");
  const transferService = read("lib/workspaces/ownership-transfer.ts");

  assert.match(editor, /تغییر آدرس عمومی/);
  assert.match(workspaceRoute, /تغییر آدرس عمومی یک عملیات مستقل است/);
  assert.doesNotMatch(workspaceRoute, /data:\s*\{[^}]*slug:\s*requestedSlug/s);
  assert.match(slugRoute, /isSameOriginMutation/);
  assert.match(slugRoute, /authenticatedWriteRateLimit/);
  assert.match(transferRoute, /isSameOriginMutation/);
  assert.match(transferService, /ownerWorkspaceId:\s*targetWorkspaceId/);
  assert.match(transferService, /creatorId/);
  assert.match(transferService, /authorUserId/);
  assert.match(transferService, /OWNERSHIP_FINANCIAL_LOCKED/);
});

test("phase 3 slug migration retains historical maker routes", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261002022000_workspace_slug_aliases/migration.sql");
  const makerService = read("lib/public-profiles/makers.ts");
  const makerPage = read("app/makers/[slug]/page.tsx");

  assert.match(schema, /model WorkspaceSlugAlias/);
  assert.match(migration, /workspace_slug_aliases/);
  assert.match(makerService, /slugAliases:\s*\{\s*some:/);
  assert.match(makerPage, /permanentRedirect/);
});
