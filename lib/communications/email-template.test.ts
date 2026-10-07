import assert from "node:assert/strict";
import test from "node:test";
import { renderRawagEmail } from "./email-template";

test("rawag email shell centers brand, title, content and CTA", () => {
  const html = renderRawagEmail({
    title: "عنوان آزمایشی",
    eyebrow: "آزمایش",
    description: "متن ایمیل",
    action: { href: "https://rawag.ir/me", label: "مشاهده" },
    footer: "پایان",
  });

  assert.match(html, /class="rawag-shell" align="center"/);
  assert.match(html, /class="rawag-card"[^>]+align="center"/);
  assert.match(html, /class="rawag-content" align="center"[^>]+text-align:center/);
  assert.match(html, />رواج<\/a>/);
  assert.match(html, /class="rawag-title"[^>]+text-align:center/);
  assert.match(html, /align="center" bgcolor="#6d28d9"/);
  assert.doesNotMatch(html, /text-align:right/);
});

test("OTP rendering exposes a plain standalone numeric code without unsafe markup", () => {
  const html = renderRawagEmail({
    title: "کد ورود <script>",
    preheader: "کد ورود رواج: 192412",
    code: {
      value: "192412",
      label: "کد یک‌بارمصرف رواج",
      validFor: "۵ دقیقه",
      note: "کد را با کسی به اشتراک نگذار.",
    },
  });

  assert.match(html, /dir="ltr"/);
  assert.match(html, />192412<\/span>/);
  assert.match(html, /font-variant-numeric:tabular-nums/);
  assert.match(html, /کد ورود رواج: 192412/);
  assert.match(html, /کد یک‌بارمصرف رواج/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /کد ورود &lt;script&gt;/);
});

test("email action rejects non-https targets", () => {
  const html = renderRawagEmail({
    title: "پیام",
    action: { href: "javascript:alert(1)", label: "باز کردن" },
  });
  assert.match(html, /href="https:\/\/rawag\.ir"/);
  assert.doesNotMatch(html, /javascript:/);
});
