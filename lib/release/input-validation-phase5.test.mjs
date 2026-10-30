import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function read(path) {
  return readFileSync(new URL("../../" + path, import.meta.url), "utf8");
}

const boundedCriticalMutationRoutes = [
  "app/api/me/workspaces/[id]/members/route.ts",
  "app/api/me/workspaces/[id]/team/invites/[inviteId]/route.ts",
  "app/api/team-invites/[id]/route.ts",
  "app/api/admin/admins/route.ts",
  "app/api/admin/admins/[id]/route.ts",
  "app/api/admin/auth/profile/route.ts",
  "app/api/admin/auth/password-change/route.ts",
  "app/api/admin/auth/password-recovery/route.ts",
  "app/api/admin/products/bulk/route.ts",
  "app/api/campaigns/[slug]/orders/[orderId]/route.ts",
  "app/api/campaign-settlements/[id]/process/route.ts",
  "app/api/campaign-stop-requests/[id]/review/route.ts",
  "app/api/campaigns/[slug]/stop-request/route.ts",
  "app/api/hamrahi/[slug]/updates/route.ts",
  "app/api/creators/[slug]/discussions/[discussionId]/replies/route.ts",
  "app/api/products/[slug]/discussions/[discussionId]/replies/route.ts",
  "app/api/needs/[slug]/discussions/[discussionId]/replies/route.ts",
  "app/api/hamrahi/[slug]/discussions/[discussionId]/replies/route.ts",
  "app/api/upload/abort/route.ts",
  "app/api/upload/client/route.ts",
  "app/api/upload/finalize/route.ts",
];

test("phase 5 privileged, financial, collaboration, discussion and upload mutations use bounded streaming JSON", () => {
  for (const path of boundedCriticalMutationRoutes) {
    const source = read(path);
    assert.match(source, /readBoundedJsonObject\s*\(\s*request\s*,\s*MAX_BODY_BYTES\s*\)/, path);
    assert.match(source, /const MAX_BODY_BYTES = (?:\d+|\d+\s*\*\s*1024);/, path);
    assert.doesNotMatch(source, /\b(?:request|req)\.(?:json|text)\s*\(/, path);
  }
});
