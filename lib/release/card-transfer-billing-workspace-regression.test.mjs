import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("manual wallet card transfers record a verified personal billing workspace on creation", () => {
  const source = read("app/api/me/wallet/card-to-card/route.ts");
  assert.match(source, /getWorkspaceMembership\(userId, "ws_personal_" \+ userId\)/);
  assert.match(source, /personalMembership\.role !== WorkspaceMemberRole\.owner/);
  assert.match(source, /personalMembership\.workspace\.createdByUserId !== userId/);
  assert.match(source, /billingWorkspaceId: personalMembership\.workspace\.id/);
});

test("production backfill is limited to unassigned wallet card transfers with verified ownership", () => {
  const repair = read("scripts/repair-legacy-card-transfer-billing-workspaces.ts");
  assert.match(repair, /billingWorkspaceId: null/);
  assert.match(repair, /method: PaymentMethod\.manual_card_to_card/);
  assert.match(repair, /purpose: PaymentPurpose\.wallet_topup/);
  assert.match(repair, /workspace\.createdByUserId !== payment\.userId/);
  assert.match(repair, /membership\.role !== WorkspaceMemberRole\.owner/);
  assert.match(repair, /data: \{ billingWorkspaceId: workspaceId \}/);
  assert.doesNotMatch(repair, /data: \{[^}]*\b(amount|status|currency|method|purpose):/);
});

test("repair precedes the production database doctor and cannot bypass its release gate", () => {
  const release = read("scripts/db-release.mjs");
  const repairAt = release.indexOf('["scripts/repair-legacy-card-transfer-billing-workspaces.ts"]');
  const doctorAt = release.indexOf('["scripts/database-doctor.ts"]');
  assert.ok(repairAt > 0 && doctorAt > repairAt);
  assert.match(release, /DATABASE_RELEASE_APPROVED/);
});
