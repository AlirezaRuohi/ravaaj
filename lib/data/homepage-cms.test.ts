import assert from "node:assert/strict";
import test from "node:test";
import { isCmsRowCurrentlyVisible } from "./homepage-cms";

const now = Date.parse("2026-07-13T12:00:00.000Z");

test("homepage CMS hides future, expired and undated scheduled records", () => {
  assert.equal(isCmsRowCurrentlyVisible({ status: "scheduled", data: { startsAt: "2026-07-14T00:00:00.000Z" } }, now), false);
  assert.equal(isCmsRowCurrentlyVisible({ status: "scheduled", data: {} }, now), false);
  assert.equal(isCmsRowCurrentlyVisible({ status: "active", data: { endsAt: "2026-07-13T10:00:00.000Z" } }, now), false);
});

test("homepage CMS shows records only inside their active window", () => {
  assert.equal(isCmsRowCurrentlyVisible({ status: "scheduled", data: { scheduledAt: "2026-07-13T10:00:00.000Z" } }, now), true);
  assert.equal(isCmsRowCurrentlyVisible({ status: "published", data: { startsAt: "2026-07-13T10:00:00.000Z", endsAt: "2026-07-14T10:00:00.000Z" } }, now), true);
  assert.equal(isCmsRowCurrentlyVisible({ status: "draft", data: {} }, now), false);
});

test("homepage CMS hides records with an invalid explicit date", () => {
  assert.equal(isCmsRowCurrentlyVisible({ status: "active", data: { endsAt: "۱۴۰۵/۰۴/۱۰" } }, now), false);
  assert.equal(isCmsRowCurrentlyVisible({ status: "scheduled", data: { startsAt: "فردا" } }, now), false);
});
