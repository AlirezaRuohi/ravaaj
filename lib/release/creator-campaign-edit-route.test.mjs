import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("creator campaign edit action uses standalone route and retains workspace identity", () => {
  const panel = read("app/(dashboard)/me/_components/CampaignsDashboardPanel.tsx");
  assert.match(panel, /editQuery = \(slug: string\) => `\/me\/hamrahi\/\$\{encodeURIComponent\(slug\)\}\/edit/);
  assert.match(panel, /\?workspace=\$\{encodeURIComponent\(workspaceId\)\}/);
  assert.match(panel, /onEdit=\{\(\) => window\.location\.assign\(editQuery\(managedCampaign\.slug\)\)\}/);
});

test("campaign edit route is independent of dashboard tab selection", () => {
  const page = read("app/(dashboard)/me/hamrahi/[slug]/edit/page.tsx");
  assert.match(page, /<CampaignSubmitForm[\s\S]*?editSlug=\{slug\}/);
  assert.match(page, /new URLSearchParams\(\{ view: "campaigns", manage: slug \}\)/);
  assert.match(page, /<Suspense fallback=/);
  assert.doesNotMatch(page, /\bredirect\(/);
});

test("form uses the route slug for edit even without a search query and keeps PATCH semantics", () => {
  const form = read("components/creator/CampaignSubmitForm.tsx");
  assert.match(form, /editSlug\?: string;/);
  assert.match(form, /const editSlug = \(editSlugProp \?\? searchParams\.get\("edit"\) \?\? ""\)\.trim\(\);/);
  assert.match(form, /fetch\(`\/api\/campaigns\/\$\{encodeURIComponent\(editSlug\)\}`/);
  assert.match(form, /method: isEditing \? "PATCH" : "POST"/);
  assert.match(form, /setInitialLoading\(true\)/);
});
