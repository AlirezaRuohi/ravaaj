import assert from "node:assert/strict";
import test from "node:test";
import { resolveCampaignAccessPolicy } from "./campaign-access-policy";

const base = {
  id: "cmp-1",
  slug: "campaign-one",
  creatorId: "owner-1",
  status: "published" as const,
  lifecycleStatus: "active",
};

test("active published campaign is public and interactive", () => {
  const access = resolveCampaignAccessPolicy(base);
  assert.equal(access.canView, true);
  assert.equal(access.canInteract, true);
  assert.equal(access.canManage, false);
});

test("ended and failed campaigns are public but read-only", () => {
  for (const lifecycleStatus of ["ended", "failed", "successful", "paused"] as const) {
    const access = resolveCampaignAccessPolicy({ ...base, lifecycleStatus });
    assert.equal(access.canView, true, lifecycleStatus);
    assert.equal(access.canInteract, false, lifecycleStatus);
  }
});

test("scheduled and archived campaigns are visible only to owner or admin", () => {
  for (const lifecycleStatus of ["scheduled", "archived"] as const) {
    const publicAccess = resolveCampaignAccessPolicy({ ...base, lifecycleStatus });
    assert.equal(publicAccess.canView, false);
    const ownerAccess = resolveCampaignAccessPolicy({ ...base, lifecycleStatus }, { userId: "owner-1" });
    assert.equal(ownerAccess.canView, true);
    assert.equal(ownerAccess.canManage, true);
    const adminAccess = resolveCampaignAccessPolicy({ ...base, lifecycleStatus }, { isAdmin: true });
    assert.equal(adminAccess.canView, true);
    assert.equal(adminAccess.canManage, true);
  }
});

test("pending review is never public", () => {
  const access = resolveCampaignAccessPolicy({ ...base, status: "pending_review" });
  assert.equal(access.canView, false);
  assert.equal(access.canInteract, false);
});
