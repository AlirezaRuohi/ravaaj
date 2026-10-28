import assert from "node:assert/strict";
import test from "node:test";
import { NEUTRAL_CREATOR_NAME, resolveCreatorDisplayIdentity } from "./creator-display";

test("incomplete publisher identity uses neutral label without profile link", () => {
  for (const name of [undefined, null, "", "  ", "سازنده رواج", "سازنده محصول", "کاربر رواج"]) {
    const identity = resolveCreatorDisplayIdentity(name, "/people/sample");
    assert.equal(identity.name, NEUTRAL_CREATOR_NAME);
    assert.equal(identity.profileHref, null);
    assert.equal(identity.isComplete, false);
  }
});

test("completed publisher identity keeps real name and public profile link", () => {
  assert.deepEqual(resolveCreatorDisplayIdentity("  فرجاد سامانه شریف  ", "/creators/farjad"), {
    name: "فرجاد سامانه شریف",
    profileHref: "/creators/farjad",
    isComplete: true,
  });
  assert.equal(resolveCreatorDisplayIdentity("علی", null).profileHref, null);
});


test("a complete workspace identity is not hidden when the person-profile identity is missing", () => {
  const publishedWorkspace = resolveCreatorDisplayIdentity("فرجاد سامانه شریف", "/creators/ferjad");
  const privatePerson = resolveCreatorDisplayIdentity(null, null);
  const effective = privatePerson.isComplete ? privatePerson : publishedWorkspace;
  assert.equal(effective.name, "فرجاد سامانه شریف");
  assert.equal(effective.profileHref, "/creators/ferjad");
  const missingWorkspace = resolveCreatorDisplayIdentity("", "/creators/personal-user");
  assert.equal(missingWorkspace.name, NEUTRAL_CREATOR_NAME);
  assert.equal(missingWorkspace.profileHref, null);
});
