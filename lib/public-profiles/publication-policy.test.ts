import assert from "node:assert/strict";
import test from "node:test";
import { isPublicCreatorProfileComplete, publicCreatorProfileIssues } from "./publication-policy";

const filled = { visibility: "public" as const, followAccountIdentity: false, displayName: "فرجاد سامانه شریف", bio: "طراحی و توسعه محصولات دیجیتال" };

test("private, missing and unfilled public identities cannot have public profiles", () => {
  assert.equal(isPublicCreatorProfileComplete({ ...filled, visibility: "private" }), false);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, visibility: undefined }), false);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, bio: "" }), false);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, displayName: "سازنده رواج" }), false);
  assert.deepEqual(Object.keys(publicCreatorProfileIssues({ ...filled, displayName: "", bio: "" })), ["displayName", "bio"]);
});

test("complete public and unlisted profiles retain their identities", () => {
  assert.equal(isPublicCreatorProfileComplete(filled), true);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, visibility: "unlisted" }), true);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, followAccountIdentity: true, displayName: "", accountName: "مینا" }), true);
  assert.equal(isPublicCreatorProfileComplete({ ...filled, followAccountIdentity: true, accountName: null }), false);
  assert.deepEqual(publicCreatorProfileIssues({ ...filled, visibility: "private", displayName: "", bio: "" }), {});
});
