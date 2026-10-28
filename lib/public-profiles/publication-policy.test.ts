import assert from "node:assert/strict";
import test from "node:test";
import { isPublicCreatorProfileComplete, isPublicCreatorProfileReadable, publicCreatorProfileIssues } from "./publication-policy";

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

test("existing public profiles without the newly required bio remain viewable", () => {
  const existing = { ...filled, bio: "" };
  assert.equal(isPublicCreatorProfileReadable(existing), true);
  assert.equal(isPublicCreatorProfileComplete(existing), false);
  assert.equal(isPublicCreatorProfileReadable({ ...existing, visibility: "private" }), false);
  assert.equal(isPublicCreatorProfileReadable({ ...existing, displayName: "" }), false);
});

test("untouched account names are not accidentally published", () => {
  assert.equal(isPublicCreatorProfileReadable({
    visibility: "public", followAccountIdentity: true, accountName: "امیر فراهانی",
    displayName: null, avatarRef: null, bio: null,
  }), false);
  assert.equal(isPublicCreatorProfileReadable({
    visibility: "public", followAccountIdentity: false, displayName: "ریپلو", avatarRef: "ravaj2",
  }), true);
  assert.equal(isPublicCreatorProfileReadable({
    visibility: "public", followAccountIdentity: true, accountName: "آزمایشی", avatarRef: "slate",
  }), true);
});
