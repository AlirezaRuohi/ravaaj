import assert from "node:assert/strict";
import test from "node:test";
import { adminSelectedAvatar, isAdminProvisionedPublisher } from "./admin-avatar";

test("admin uploaded logo is usable without publishing the personal profile", () => {
  assert.equal(adminSelectedAvatar({
    source: "admin_provisioned", provisionedByAdmin: true, avatarUrl: "https://rawag.ir/farjad-logo.webp",
  }), "https://rawag.ir/farjad-logo.webp");
});
test("saved dark Rawag presets are respected", () => {
  assert.equal(adminSelectedAvatar({ source: "admin_provisioned", provisionedByAdmin: true, avatarUrl: "ravaj2" }), "ravaj2");
  assert.equal(adminSelectedAvatar({ source: "admin_provisioned", provisionedByAdmin: true, avatarUrl: "slate" }), "slate");
});
test("private personal images and untrusted URLs cannot be inferred from account data", () => {
  assert.equal(adminSelectedAvatar({ source: "personal", provisionedByAdmin: false, avatarUrl: "https://rawag.ir/private.webp" }), null);
  assert.equal(adminSelectedAvatar({ source: "admin_provisioned", provisionedByAdmin: true, avatarUrl: "https://tracker.invalid/pixel.webp" }), null);
});

test("admin product identity is published only for an expressly admin-provisioned, unclaimed owner", () => {
  assert.equal(isAdminProvisionedPublisher({
    source: "admin_provisioned", provisionedByAdmin: true, claimStatus: "unclaimed",
  }), true);
  assert.equal(isAdminProvisionedPublisher({ source: "admin", provisionedByAdmin: false }), false);
  assert.equal(isAdminProvisionedPublisher({ source: "admin_provisioned", provisionedByAdmin: true, claimStatus: "handed_over" }), false);
  assert.equal(isAdminProvisionedPublisher(null), false);
});
