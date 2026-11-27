import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";

test("the retired automation comparison guide stays unpublished", () => {
  assert.equal(existsSync("app/guide/tameshk-flow-vs-n8n/page.tsx"), false);
});
