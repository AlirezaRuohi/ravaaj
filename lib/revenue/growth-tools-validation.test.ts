import assert from "node:assert/strict";
import test from "node:test";
import {
  GrowthToolError,
  boundedInteger,
  parseDate,
  parseGrowthFeedbackRating,
  performanceAlertWindow,
  requiredText,
  safeHttpUrl,
  validateGrowthToolPayload,
} from "./growth-tools-validation";

function expectCode(operation: () => unknown, code: string) {
  assert.throws(operation, (error: unknown) => error instanceof GrowthToolError && error.code === code);
}

test("validates feedback form creation and status-only updates", () => {
  validateGrowthToolPayload("feedback", {
    tool: "feedback",
    title: "فرم بازخورد",
    prompt: "نظر خود را درباره محصول بنویسید.",
    status: "active",
    allowAnonymous: true,
  }, "create");
  validateGrowthToolPayload("feedback", { tool: "feedback", id: "form-1", status: "paused" }, "update");
});

test("rejects malformed feedback fields and unknown properties", () => {
  expectCode(() => validateGrowthToolPayload("feedback", { tool: "feedback", title: "x", prompt: "متن معتبر" }, "create"), "INVALID_INPUT");
  expectCode(() => validateGrowthToolPayload("feedback", { tool: "feedback", title: "عنوان معتبر", prompt: "متن معتبر", allowAnonymous: "true" }, "create"), "INVALID_INPUT");
  expectCode(() => validateGrowthToolPayload("feedback", { tool: "feedback", id: "form-1", status: "deleted" }, "update"), "INVALID_STATUS");
  expectCode(() => validateGrowthToolPayload("feedback", { tool: "feedback", id: "form-1", extra: true, status: "paused" }, "update"), "INVALID_INPUT");
  expectCode(() => validateGrowthToolPayload("feedback", { tool: "feedback", id: "form-1" }, "update"), "INVALID_INPUT");
});

test("validates performance alert metric, operator, integer threshold and bounded windows", () => {
  validateGrowthToolPayload("alert", {
    tool: "alert",
    metric: "valid_views",
    operator: "gte",
    threshold: 100,
    windowDays: 7,
    cooldownHours: 24,
    status: "active",
  }, "create");
  expectCode(() => validateGrowthToolPayload("alert", { tool: "alert", metric: "revenue", operator: "gte", threshold: 1 }, "create"), "INVALID_METRIC");
  expectCode(() => validateGrowthToolPayload("alert", { tool: "alert", metric: "sessions", operator: "between", threshold: 1 }, "create"), "INVALID_OPERATOR");
  expectCode(() => validateGrowthToolPayload("alert", { tool: "alert", metric: "sessions", operator: "gte", threshold: 1.5 }, "create"), "INVALID_NUMBER");
  expectCode(() => validateGrowthToolPayload("alert", { tool: "alert", metric: "sessions", operator: "gte", threshold: 1, windowDays: 14 }, "create"), "INVALID_WINDOW");
  expectCode(() => validateGrowthToolPayload("alert", { tool: "alert", metric: "sessions", operator: "gte", threshold: 1, cooldownHours: 0 }, "create"), "INVALID_NUMBER");
});

test("validates offer text, public URLs and strict ISO dates", () => {
  validateGrowthToolPayload("offer", {
    tool: "offer",
    title: "پیشنهاد ویژه",
    description: "توضیح کوتاه",
    ctaLabel: "مشاهده",
    ctaUrl: "https://example.com/offer",
    startsAt: "2026-10-30T10:00:00.000Z",
    endsAt: "2026-11-01T10:00:00.000Z",
    status: "active",
  }, "create");
  expectCode(() => validateGrowthToolPayload("offer", {
    tool: "offer",
    title: "پیشنهاد ویژه",
    ctaUrl: "javascript:alert(1)",
    endsAt: "2026-11-01T10:00:00.000Z",
  }, "create"), "INVALID_URL");
  expectCode(() => validateGrowthToolPayload("offer", {
    tool: "offer",
    title: "پیشنهاد ویژه",
    endsAt: "01/11/2026",
  }, "create"), "INVALID_DATE");
});

test("validates shared text, integer, URL and date helpers", () => {
  assert.equal(requiredText("عنوان معتبر", 40, "عنوان"), "عنوان معتبر");
  expectCode(() => requiredText("x".repeat(41), 40, "عنوان"), "INVALID_INPUT");
  assert.equal(boundedInteger("۱۲۳", 0, 200, "عدد"), 123);
  expectCode(() => boundedInteger("12.5", 0, 200, "عدد"), "INVALID_NUMBER");
  assert.equal(performanceAlertWindow("۳۰"), 30);
  assert.equal(safeHttpUrl("https://example.com"), "https://example.com/");
  expectCode(() => safeHttpUrl("http://127.0.0.1"), "INVALID_URL");
  assert.equal(parseDate("2026-10-30T10:00:00.000Z").toISOString(), "2026-10-30T10:00:00.000Z");
  expectCode(() => parseDate("2026-02-30T10:00:00Z"), "INVALID_DATE");
});

test("feedback ratings reject coercion and accept only numeric values from one to five", () => {
  assert.equal(parseGrowthFeedbackRating(null), null);
  assert.equal(parseGrowthFeedbackRating(5), 5);
  assert.equal(parseGrowthFeedbackRating("۳"), 3);
  for (const value of [true, false, "3.0", "1e0", 0, 6, {}, []]) {
    expectCode(() => parseGrowthFeedbackRating(value), "INVALID_RATING");
  }
});

test("update payloads reject empty changes, mismatched tool names and injected keys", () => {
  expectCode(() => validateGrowthToolPayload("alert", { tool: "offer", id: "rule-1", status: "paused" }, "update"), "INVALID_INPUT");
  expectCode(() => validateGrowthToolPayload("offer", { tool: "offer", id: "offer-1" }, "update"), "INVALID_INPUT");
  expectCode(() => validateGrowthToolPayload("offer", { tool: "offer", id: "offer-1", status: "paused", admin: true }, "update"), "INVALID_INPUT");
});
