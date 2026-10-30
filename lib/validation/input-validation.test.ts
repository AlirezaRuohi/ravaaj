import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidEmailAddress,
  isValidIntegerInput,
  isValidIsoDateTime,
  isValidIranianMobile,
  isValidIranianPhone,
  isValidIranianPostalCode,
  isValidPersonName,
  isValidPublicHttpUrl,
  isValidSlug,
  isValidTextInput,
  normalizeInputDigits,
  normalizeIranianPhone,
} from "./input-validation";

test("normalizes Persian and Arabic digits", () => {
  assert.equal(normalizeInputDigits("۰۱۲۳۴۵۶۷۸۹"), "0123456789");
  assert.equal(normalizeInputDigits("٠١٢٣٤٥٦٧٨٩"), "0123456789");
});

test("validates names without rejecting Persian or Latin names", () => {
  assert.equal(isValidPersonName("علی اصغر شریعت حسینی"), true);
  assert.equal(isValidPersonName("Mary-Jane O'Connor"), true);
  assert.equal(isValidPersonName("نام123"), false);
  assert.equal(isValidPersonName(""), false);
});

test("validates text length and rejects control characters", () => {
  assert.equal(isValidTextInput("توضیح معتبر", { min: 2, max: 20 }), true);
  assert.equal(isValidTextInput("x".repeat(21), { max: 20 }), false);
  assert.equal(isValidTextInput("خط اول\nخط دوم", { max: 30, multiline: true }), true);
  assert.equal(isValidTextInput("خط اول\nخط دوم", { max: 30 }), false);
  assert.equal(isValidTextInput("متن\u0000مخرب", { max: 30, multiline: true }), false);
  assert.equal(isValidTextInput("متن\u0085مخرب", { max: 30, multiline: true }), false);
  assert.equal(isValidTextInput("متن\u2028ادامه", { max: 30 }), false);
  assert.equal(isValidTextInput("متن\u2029ادامه", { max: 30 }), false);
  assert.equal(isValidTextInput("متن\u202eمخرب", { max: 30, multiline: true }), false);
  assert.equal(isValidTextInput("متن\u2066مخرب", { max: 30, multiline: true }), false);
  assert.equal(isValidTextInput("می\u200cروم", { max: 30 }), true);
});

test("normalizes and validates Iranian mobile and landline numbers", () => {
  assert.equal(normalizeIranianPhone("+98 912 345 6789"), "09123456789");
  assert.equal(isValidIranianMobile("۰۹۱۲۳۴۵۶۷۸۹"), true);
  assert.equal(isValidIranianMobile("02156524025"), false);
  assert.equal(isValidIranianPhone("02156524025"), true);
  assert.equal(isValidIranianPhone("12345"), false);
});

test("validates ten-digit postal codes", () => {
  assert.equal(isValidIranianPostalCode("۱۲۳۴۵۶۷۸۹۰"), true);
  assert.equal(isValidIranianPostalCode("123456789"), false);
  assert.equal(isValidIranianPostalCode("12345678901"), false);
});

test("validates email addresses", () => {
  assert.equal(isValidEmailAddress("hello@example.com"), true);
  assert.equal(isValidEmailAddress("first.last+tag@example.co.uk"), true);
  assert.equal(isValidEmailAddress("hello@@example.com"), false);
  assert.equal(isValidEmailAddress("hello @example.com"), false);
  assert.equal(isValidEmailAddress("hello@example"), false);
});

test("validates Persian and Latin slugs", () => {
  assert.equal(isValidSlug("فرجاد-سامانه-شریف"), true);
  assert.equal(isValidSlug("rawag-2026"), true);
  assert.equal(isValidSlug("bad_slug"), false);
  assert.equal(isValidSlug("bad/slug"), false);
  assert.equal(isValidSlug("x".repeat(71)), false);
});

test("validates safe public HTTP destinations", () => {
  assert.equal(isValidPublicHttpUrl("https://example.com/path"), true);
  assert.equal(isValidPublicHttpUrl("http://example.com", { httpsOnly: true }), false);
  assert.equal(isValidPublicHttpUrl("example.com", { allowBareDomain: true, httpsOnly: true }), true);
  assert.equal(isValidPublicHttpUrl("javascript:alert(1)"), false);
  assert.equal(isValidPublicHttpUrl("https://user:pass@example.com"), false);
  assert.equal(isValidPublicHttpUrl("https://localhost/private"), false);
  assert.equal(isValidPublicHttpUrl("https://192.168.1.10/private"), false);
  for (const unsafe of [
    "https://100.64.0.1",
    "https://192.0.2.1",
    "https://198.18.0.1",
    "https://198.51.100.1",
    "https://203.0.113.1",
    "https://[::ffff:7f00:1]",
    "https://[::ffff:c0a8:101]",
    "https://[2001:db8::1]",
    "https://[2002:7f00:1::1]",
    "https://example..com",
    "https://-bad.example",
    "https://bad-.example",
    "https://example.123",
    "https://service.example",
    "https://service.test",
  ]) {
    assert.equal(isValidPublicHttpUrl(unsafe), false, unsafe);
  }
  assert.equal(isValidPublicHttpUrl("https://1.1.1.1"), true);
  assert.equal(isValidPublicHttpUrl("https://[2606:4700:4700::1111]"), true);
  assert.equal(isValidPublicHttpUrl("https://example.com."), true);
  assert.equal(isValidPublicHttpUrl("//example.com/path"), false);
});

test("validates ISO dates and date-times without accepting normalized invalid dates", () => {
  assert.equal(isValidIsoDateTime("2026-10-30"), true);
  assert.equal(isValidIsoDateTime("2026-10-30T14:30"), true);
  assert.equal(isValidIsoDateTime("2026-10-30T14:30:15.123Z"), true);
  assert.equal(isValidIsoDateTime("2026-10-30T14:30:15+03:30"), true);
  assert.equal(isValidIsoDateTime("2026-10-30T14:30:15+14:00"), true);
  for (const value of [
    "01/02/2026",
    "2026-02-30T10:00:00Z",
    "2026-13-01",
    "2026-10-30 10:00",
    "2026-10-30T25:00Z",
    "2026-10-30T10:61Z",
    "2026-10-30T10:00+14:01",
    "2026-10-30T10",
    20261030,
  ]) {
    assert.equal(isValidIsoDateTime(value), false, String(value));
  }
});

test("validates bounded integer input", () => {
  assert.equal(isValidIntegerInput("۱۲۳", { min: 1, max: 200 }), true);
  assert.equal(isValidIntegerInput("12.5", { min: 1, max: 200 }), false);
  assert.equal(isValidIntegerInput("-1", { min: 0 }), false);
  assert.equal(isValidIntegerInput("201", { min: 1, max: 200 }), false);
});
