import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("auth entrypoints use the production email placeholder and auth2 uses a local Iranian phone input", () => {
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  const modal = read("components/auth/AuthModal.tsx");
  const legacyAuth = read("components/auth/AuthFlowClient.tsx");
  assert.match(auth2, /placeholder="email@example\.com"/);
  assert.match(modal, /mode === "email" \? "email@example\.com"/);
  assert.match(legacyAuth, /placeholder="email@example\.com"/);
  assert.doesNotMatch(auth2, />\+98\s*</);
  assert.doesNotMatch(auth2, /ChevronDown/);
  assert.match(auth2, /autoComplete="tel-national"/);
});

test("hamrahi detail keeps four ordered gifts in preview and hides the more button when there is no overflow", () => {
  const detail = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
  assert.match(detail, /const previewPackages = availablePackages\.slice\(0, 4\)/);
  assert.match(detail, /const overflowPackages = availablePackages\.slice\(4\)/);
  assert.match(detail, /const hasMoreGifts = overflowPackages\.length > 0/);
  assert.match(detail, /\{hasMoreGifts \? \(/);
  assert.match(detail, /showAllGifts && hasMoreGifts/);
  assert.doesNotMatch(detail, /previewPackages[\s\S]{0,120}sort\(/);
});

test("campaign reward order is user-controlled and persists through sortOrder", () => {
  const form = read("components/creator/CampaignSubmitForm.tsx");
  const campaigns = read("lib/data/campaigns.ts");
  assert.match(form, /function reorderReward\(/);
  assert.match(form, /draggable=\{!disabled\}/);
  assert.match(form, /<GripVertical/);
  assert.match(form, /setRewards\(next\);/);
  assert.doesNotMatch(form, /setRewards\(next\.sort\(/);
  assert.match(campaigns, /rewardTiers: \{ where: \{ active: true \}, orderBy: \{ sortOrder: "asc" \} \}/);
  assert.match(campaigns, /sortOrder: index/);
});
