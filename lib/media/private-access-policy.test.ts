import assert from "node:assert/strict";
import test from "node:test";
import { decidePrivateMediaAccess } from "./private-access-policy";

const base = {
  userId: "other-user",
  admin: null,
  uploaderUserId: "uploader",
  ownerType: "campaign",
  ownerId: "campaign-1",
  usage: "evidence",
  entityOwnerUserId: "campaign-owner",
  managerUserIds: ["manager"],
  reviewerUserIds: ["reviewer"],
  supportUserIds: ["support"],
};

test("private media grants only scoped participants", () => {
  for (const [userId, reason] of [
    ["uploader", "uploader"],
    ["campaign-owner", "entity-owner"],
    ["manager", "explicit-manager"],
    ["reviewer", "assigned-reviewer"],
    ["support", "assigned-support"],
  ] as const) {
    assert.deepEqual(decidePrivateMediaAccess({ ...base, userId }), {
      allowed: true,
      reason,
    });
  }
});

test("unrelated users and admins without evidence permission are denied", () => {
  assert.equal(decidePrivateMediaAccess(base).allowed, false);
  assert.equal(
    decidePrivateMediaAccess({
      ...base,
      userId: null,
      admin: {
        adminId: "admin-1",
        email: "admin@example.test",
        role: "تحلیل‌گر",
        permissions: [],
      },
    }).allowed,
    false,
  );
});
