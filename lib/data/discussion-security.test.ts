import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("public product and need discussions only expose published rows", () => {
  const source = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  assert.match(source, /productId: p\.id, moderationStatus: "published", deletedAt: null/);
  assert.match(source, /needId: need\.id, moderationStatus: "published", deletedAt: null/);
});

test("discussion roles are derived from ownership instead of request bodies", () => {
  const products = readFileSync(new URL("./products.ts", import.meta.url), "utf8");
  const campaigns = readFileSync(new URL("./campaigns.ts", import.meta.url), "utf8");
  assert.match(products, /userRole: input\.userId === product\.creatorId \? "سازنده" : "کاربر"/);
  assert.match(products, /userRole: input\.userId === need\.authorUserId \? "سازنده" : "کاربر"/);
  assert.doesNotMatch(products, /userRole: input\.role\?\.trim\(\)/);
  assert.doesNotMatch(campaigns, /userRole: cleanText\(input\.role\)/);
});

