import assert from "node:assert/strict";
import test from "node:test";
import { decideUserMediaOwnerAccess } from "./ownership-policy";

test("foreign owner cannot attach media", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "product",
      requestedOwnerId: "slug",
      userId: "u1",
      ownerUserId: "u2",
      canonicalOwnerId: "p1",
      found: true,
      status: "draft",
    }),
    {
      ok: false,
      status: 403,
      error: "اجازه تغییر رسانه محصول دیگری را نداری.",
    },
  );
});

test("owner can attach directly to a draft", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "need",
      requestedOwnerId: "need-slug",
      userId: "u1",
      ownerUserId: "u1",
      canonicalOwnerId: "n1",
      found: true,
      status: "draft",
    }),
    {
      ok: true,
      canAttach: true,
      canonicalOwnerId: "n1",
    },
  );
});

test("published media upload is review-only", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "campaign",
      requestedOwnerId: "campaign-slug",
      userId: "u1",
      ownerUserId: "u1",
      canonicalOwnerId: "c1",
      found: true,
      status: "published",
    }),
    {
      ok: true,
      canAttach: false,
      canonicalOwnerId: "c1",
    },
  );
});

test("unbound user upload is rejected", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "none",
      requestedOwnerId: "",
      userId: "u1",
    }),
    {
      ok: false,
      status: 400,
      error: "آپلود کاربر باید به یک موجودیت متعلق به خودش متصل باشد.",
    },
  );
});


test("owner can attach media directly to a product that needs edits", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "product",
      requestedOwnerId: "product-slug",
      userId: "u1",
      ownerUserId: "u1",
      canonicalOwnerId: "p1",
      found: true,
      status: "needs_edit",
    }),
    { ok: true, canAttach: true, canonicalOwnerId: "p1" },
  );
});

test("published product media remains review-only until the edit is approved", () => {
  assert.deepEqual(
    decideUserMediaOwnerAccess({
      ownerType: "product",
      requestedOwnerId: "product-slug",
      userId: "u1",
      ownerUserId: "u1",
      canonicalOwnerId: "p1",
      found: true,
      status: "published",
    }),
    { ok: true, canAttach: false, canonicalOwnerId: "p1" },
  );
});
