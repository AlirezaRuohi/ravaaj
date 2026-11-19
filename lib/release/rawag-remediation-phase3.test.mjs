import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("phase 3 publisher UX handles single and multiple identities explicitly", () => {
  const selector = read("components/identity/PublisherIdentitySelector.tsx");
  assert.match(selector, /items\.length === 1/);
  assert.match(selector, /plusBadge=\{only\.plusBadge === true\}/);
  assert.match(selector, /هویت شخصی.*هویت مستقل/);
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
  assert.match(transferService, /OWNERSHIP_TARGET_QUOTA_EXCEEDED/);
  assert.match(transferService, /rawag-workspace-storage/);
  assert.match(transferService, /rawag-growth/);
});

test("phase 3 slug migration retains historical maker routes", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261002022000_workspace_slug_aliases/migration.sql");
  const makerService = read("lib/public-profiles/makers.ts");
  const makerPage = read("app/makers/[slug]/page.tsx");

  assert.match(schema, /model WorkspaceSlugAlias/);
  assert.match(migration, /workspace_slug_aliases/);
  assert.match(makerService, /resolveMakerCanonicalSlug/);
  assert.match(makerService, /isDatabaseSchemaDriftError/);
  assert.match(makerService, /workspaceSlugAlias\.findUnique/);
  assert.match(makerPage, /permanentRedirect/);
});

test("personal identity sync respects independent public identity and never rewrites public slug", () => {
  const service = read("lib/workspaces/service.ts");
  const syncStart = service.indexOf("export async function syncPersonalWorkspaceProfile");
  const syncEnd = service.indexOf("export async function createOrganizationWorkspace", syncStart);
  assert.ok(syncStart >= 0 && syncEnd > syncStart);
  const sync = service.slice(syncStart, syncEnd);

  assert.match(sync, /followAccountIdentity/);
  assert.ok(
    sync.includes("avatar: followsAccountIdentity ? user.avatar : workspace.avatar"),
    "account-follow mode may update avatar while independent mode preserves the workspace avatar",
  );
  assert.ok(
    sync.includes("bio: followsAccountIdentity ? user.bio : workspace.bio"),
    "account-follow mode may update bio while independent mode preserves the workspace bio",
  );
  assert.doesNotMatch(sync, /slug\\s*[:,]/);
});

test("ownership transfer supports older content by accepting an explicit slug", () => {
  const panel = read("components/identity/OwnershipTransferPanel.tsx");
  assert.match(panel, /ownership-transfer-/);
  assert.match(panel, /شناسه محتوای قدیمی‌تر/);
  assert.doesNotMatch(panel, /برای موارد قدیمی‌تر ابتدا از داشبورد/);
});

test("identity impact reads stay content-role scoped", () => {
  const route = read("app/api/me/workspaces/[id]/related-content/route.ts");
  assert.match(route, /canManageWorkspaceContent/);
  assert.match(route, /اجازه مشاهده محتوای خصوصی/);
});
