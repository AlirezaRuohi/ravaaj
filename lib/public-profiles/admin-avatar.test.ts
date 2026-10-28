import assert from "node:assert/strict";
import test from "node:test";
import { adminSelectedAvatar } from "./admin-avatar";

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
