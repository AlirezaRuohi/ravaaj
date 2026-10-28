import assert from "node:assert/strict";
import test from "node:test";
import { resolveCreatorAvatar } from "./creator-avatar";

const workspaceLogo = "https://rawag.ir/static/creator-logo.webp";
const chosenPhoto = "https://www.ravaaj.ir/static/chosen-avatar.webp";

test("a published personal avatar is retained even when display name comes from workspace", () => {
  assert.equal(resolveCreatorAvatar({
    identityComplete: true,
    personProfileVisible: true,
    followAccountIdentity: false,
    publicProfileAvatar: chosenPhoto,
    workspaceAvatar: workspaceLogo,
  }), chosenPhoto);
});

test("explicit account-following uses the account photo before the saved public photo", () => {
  assert.equal(resolveCreatorAvatar({
    identityComplete: true,
    personProfileVisible: true,
    followAccountIdentity: true,
    accountAvatar: "emerald",
    publicProfileAvatar: chosenPhoto,
    workspaceAvatar: workspaceLogo,
  }), "emerald");
});

test("a saved workspace logo is shown when there is no usable visible person photo", () => {
  assert.equal(resolveCreatorAvatar({
    identityComplete: true,
    personProfileVisible: false,
    followAccountIdentity: false,
    publicProfileAvatar: chosenPhoto,
    workspaceAvatar: workspaceLogo,
  }), workspaceLogo);
});

test("private avatar drafts and incomplete identities are not exposed", () => {
  assert.equal(resolveCreatorAvatar({
    identityComplete: true,
    personProfileVisible: false,
    followAccountIdentity: false,
    publicProfileAvatar: chosenPhoto,
    workspaceAvatar: null,
  }), null);
  assert.equal(resolveCreatorAvatar({
    identityComplete: false,
    personProfileVisible: true,
    followAccountIdentity: false,
    publicProfileAvatar: chosenPhoto,
    workspaceAvatar: workspaceLogo,
  }), null);
});

test("untrusted third-party and invalid image URLs are not loaded as public identity images", () => {
  assert.equal(resolveCreatorAvatar({
    identityComplete: true,
    personProfileVisible: true,
    followAccountIdentity: false,
    publicProfileAvatar: "https://untrusted.example.com/track.png",
    workspaceAvatar: workspaceLogo,
  }), workspaceLogo);
});
