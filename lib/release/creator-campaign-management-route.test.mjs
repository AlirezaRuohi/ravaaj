import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("campaign management is a dedicated authenticated route, not a lossy redirect", () => {
  const page = read("app/(dashboard)/me/hamrahi/[slug]/page.tsx");
  assert.doesNotMatch(page, /\bredirect\(/);
  assert.match(page, /getSessionUserId\(\)/);
  assert.match(page, /canManageWorkspaceContent\(membership\.role\)/);
  assert.match(page, /getWorkspaceMembership\(userId, workspaceId\)/);
  assert.match(page, /getCreatorCampaignDashboardItems\(userId, \{/);
  assert.match(page, /slug,\s*take: 1,/);
  assert.match(page, /workspaceId: membership\.workspace\.id/);
  assert.match(page, /includeLegacyUserOwned: membership\.workspace\.type === WorkspaceType\.personal/);
  assert.match(page, /if \(!campaign\) notFound\(\)/);
});

test("management UI preserves workspace for back/edit and shows delete confirmation", () => {
  const client = read("app/(dashboard)/me/hamrahi/[slug]/CampaignManagementPageClient.tsx");
  assert.match(client, /<CampaignManageDetail/);
  assert.match(client, /&workspace=\$\{encodeURIComponent\(workspaceId\)\}/);
  assert.match(client, /onEdit=\{\(\) => window\.location\.assign\(editHref\)\}/);
  assert.match(client, /onBack=\{\(\) => window\.location\.assign\(listHref\)\}/);
  assert.match(client, /setConfirmDelete\(true\)/);
  assert.match(client, /<ModalPortal/);
  assert.match(client, /fetchDashboardJson\(/);
});

test("dashboard card links to dedicated campaign management route with workspace", () => {
  const panel = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  assert.match(panel, /href=\{\`\/me\/hamrahi\/\$\{encodeURIComponent\(c\.slug\)\}/);
  assert.match(panel, /\?workspace=\$\{encodeURIComponent\(workspaceId\)\}/);
});
