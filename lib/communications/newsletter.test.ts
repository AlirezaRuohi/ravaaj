import assert from "node:assert/strict";
import test from "node:test";
import {
  createNewsletterToken,
  hashNewsletterToken,
  newsletterTokenMatches,
} from "./newsletter";

test("newsletter confirmation tokens are random and verifiable", () => {
  const first = createNewsletterToken();
  const second = createNewsletterToken();
  assert.notEqual(first, second);
  const hash = hashNewsletterToken(first);
  assert.equal(newsletterTokenMatches(first, hash), true);
  assert.equal(newsletterTokenMatches(second, hash), false);
});
