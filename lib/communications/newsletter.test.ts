import assert from "node:assert/strict";
import test from "node:test";
import {
  createNewsletterToken,
  hashNewsletterToken,
  newsletterTokenMatches,
  newsletterConfirmationExpiresAt,
  isNewsletterConfirmationExpired,
  newsletterUnsubscribeToken,
  newsletterUnsubscribeTokenMatches,
} from "./newsletter";
import { createGuestReminderCancelToken, verifyGuestReminderCancelToken } from "./launch-reminder-token";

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

test("newsletter unsubscribe links stay stable across campaigns", () => {
  const first = newsletterUnsubscribeToken("NL-TEST");
  const second = newsletterUnsubscribeToken("NL-TEST");
  assert.equal(first, second);
  assert.equal(newsletterUnsubscribeTokenMatches("NL-TEST", first), true);
  assert.equal(newsletterUnsubscribeTokenMatches("NL-OTHER", first), false);
});

test("guest launch reminders have scoped cancellation tokens", () => {
  const token = createGuestReminderCancelToken("LR-TEST");
  assert.equal(verifyGuestReminderCancelToken(token), "LR-TEST");
  assert.equal(verifyGuestReminderCancelToken(`${token}x`), null);
});
