import assert from "node:assert/strict";
import test from "node:test";
import {
  createNewsletterToken,
  hashNewsletterToken,
  newsletterTokenMatches,
  newsletterConfirmationExpiresAt,
  isNewsletterConfirmationExpired,
} from "./newsletter";

test("newsletter confirmation tokens are random and verifiable", () => {
  const first = createNewsletterToken();
  const second = createNewsletterToken();
  assert.notEqual(first, second);
  const hash = hashNewsletterToken(first);
  assert.equal(newsletterTokenMatches(first, hash), true);
  assert.equal(newsletterTokenMatches(second, hash), false);
});

test("newsletter confirmation expires after 24 hours", () => {
  const now = Date.UTC(2026, 6, 13, 12);
  const expiresAt = newsletterConfirmationExpiresAt(now);
  assert.equal(isNewsletterConfirmationExpired(expiresAt, now + 23 * 60 * 60 * 1000), false);
  assert.equal(isNewsletterConfirmationExpired(expiresAt, now + 24 * 60 * 60 * 1000), true);
  assert.equal(isNewsletterConfirmationExpired(undefined, now), true);
});
