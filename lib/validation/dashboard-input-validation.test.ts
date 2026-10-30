import assert from "node:assert/strict";
import test from "node:test";
import {
  isPlainInputRecord,
  parseLocalizedIntegerAmount,
  validateDashboardTextFields,
  validateSupportMessageInput,
  validateSupportTicketInput,
} from "./dashboard-input-validation";

test("support tickets validate required subject, description and category", () => {
  assert.deepEqual(validateSupportTicketInput({
    subject: "مشکل پرداخت",
    message: "پرداخت انجام شده اما وضعیت سفارش تغییر نکرده است.",
    category: "پرداخت و پاداش",
  }), {
    ok: true,
    subject: "مشکل پرداخت",
    message: "پرداخت انجام شده اما وضعیت سفارش تغییر نکرده است.",
    category: "پرداخت و پاداش",
  });
  assert.equal(validateSupportTicketInput({ subject: "x", message: "شرح کافی برای تیکت" }).ok, false);
  assert.equal(validateSupportTicketInput({ subject: "موضوع معتبر", message: "x".repeat(5001) }).ok, false);
  assert.equal(validateSupportTicketInput({ subject: "موضوع\nنامعتبر", message: "شرح کافی برای تیکت" }).ok, false);
  assert.equal(validateSupportTicketInput({ subject: "موضوع معتبر", message: "شرح کافی برای تیکت", category: "x".repeat(61) }).ok, false);
  assert.equal(validateSupportTicketInput([]).ok, false);
});

test("support replies reject blank, oversized and non-string values", () => {
  assert.equal(validateSupportMessageInput("پاسخ معتبر").ok, true);
  assert.equal(validateSupportMessageInput("   ").ok, false);
  assert.equal(validateSupportMessageInput("x".repeat(5001)).ok, false);
  assert.equal(validateSupportMessageInput({ body: "پیام" }).ok, false);
});

test("admin text rules reject non-string, multiline single-line and oversized values", () => {
  assert.equal(validateDashboardTextFields({
    subject: "موضوع معتبر",
    body: "شرح\nکامل",
  }, {
    subject: { label: "موضوع", min: 3, max: 120 },
    body: { label: "شرح", max: 5000, multiline: true },
  }), null);
  assert.match(validateDashboardTextFields({ subject: "x".repeat(121) }, {
    subject: { label: "موضوع", max: 120 },
  }) ?? "", /موضوع/);
  assert.notEqual(validateDashboardTextFields({ subject: 42 }, {
    subject: { label: "موضوع", max: 120 },
  }), null);
  assert.equal(validateDashboardTextFields({ optional: "" }, {
    optional: { label: "یادداشت", max: 120 },
  }), null);
});

test("support route guards reject null and array JSON bodies", () => {
  assert.equal(isPlainInputRecord(null), false);
  assert.equal(isPlainInputRecord([]), false);
  assert.equal(isPlainInputRecord("invalid"), false);
  assert.equal(isPlainInputRecord({ id: "ticket-id", status: "closed" }), true);
});
test("localized wallet amounts accept Persian digits and valid grouping only", () => {
  assert.equal(parseLocalizedIntegerAmount(250000, { min: 10000, max: 1000000000 }), 250000);
  assert.equal(parseLocalizedIntegerAmount("۲۵۰٬۰۰۰", { min: 10000, max: 1000000000 }), 250000);
  assert.equal(parseLocalizedIntegerAmount("1,000,000", { min: 10000, max: 1000000000 }), 1000000);
  assert.equal(parseLocalizedIntegerAmount("1٬000٬000", { min: 10000, max: 1000000000 }), 1000000);
  assert.equal(parseLocalizedIntegerAmount("1,000٬000", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("1,2,3", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("10,00", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("-100000", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("10000 تومان", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("9999", { min: 10000, max: 1000000000 }), null);
  assert.equal(parseLocalizedIntegerAmount("1000000001", { min: 10000, max: 1000000000 }), null);
});
