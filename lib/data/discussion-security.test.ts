import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("public product and need discussions only expose published rows", () => {
  const source = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  assert.match(source, /productId: p\.id, moderationStatus: "published", deletedAt: null/);
  const reader = readFileSync(new URL("./entity-discussions.ts", import.meta.url), "utf8");
  assert.match(reader, /needId: row\.id/);
  assert.match(reader, /moderationStatus: "published", deletedAt: null/);
});

test("discussion roles are derived from workspace ownership instead of request bodies", () => {
  const products = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  const campaigns = readFileSync(new URL("./campaigns.ts", import.meta.url), "utf8");

  assert.match(products, /ownerWorkspaceId: product\.ownerWorkspaceId,[\s\S]*legacyOwnerUserId: product\.creatorId/);
  assert.match(products, /ownerWorkspaceId: need\.ownerWorkspaceId,[\s\S]*legacyOwnerUserId: need\.authorUserId/);
  assert.match(products, /userRole: isMaker \? "سازنده" : "کاربر"/);
  assert.doesNotMatch(products, /userRole: input\.role\?\.trim\(\)/);
  assert.doesNotMatch(campaigns, /userRole: cleanText\(input\.role\)/);
});



test("product discussion edit and delete routes reject discussion ids from another product slug", () => {
  const route = readFileSync(
    new URL("../../app/api/products/[slug]/discussions/[discussionId]/route.ts", import.meta.url),
    "utf8",
  );
  const products = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  assert.match(route, /dbProductDiscussionMatches\(slug, discussionId\)/);
  assert.match(products, /product: \{ is: \{ slug \} \}/);
});
