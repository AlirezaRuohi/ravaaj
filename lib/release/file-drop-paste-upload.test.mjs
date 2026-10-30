import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const surfaces = [
  "components/creator/ProductSubmitForm.tsx",
  "components/creator/CampaignSubmitForm.tsx",
  "components/needs/NeedSubmitForm.tsx",
  "components/hamrahi/CampaignMediaManager.tsx",
  "app/admin/_components/AdminNeedSubmitForm.tsx",
  "app/admin/_components/AdminAvatarUploadField.tsx",
  "app/admin/_components/MediaAdminClient.tsx",
  "app/(dashboard)/me/public-profile/PublicProfileEditorClient.tsx"
];

test("file drop and clipboard intake use existing upload entrypoints", () => {
  const source = readFileSync("components/media/FileDropPasteArea.tsx", "utf8");
  assert.match(source, /onDrop=\{drop\}/);
  assert.match(source, /onPaste=\{paste\}/);
  assert.match(source, /event\.preventDefault\(\)/);
  assert.match(source, /if \(disabled\) return/);
  for (const path of surfaces) assert.match(readFileSync(path, "utf8"), /<FileDropPasteArea\b/, path);
  assert.doesNotMatch(readFileSync(surfaces[0], "utf8"), /فایل را اینجا بکشید/);
});
