import assert from "node:assert/strict";
import { test } from "node:test";
import { describeOnboardingAnswers, parseOnboarding } from "./answers";
import { onboardingHref, safeOnboardingDestination } from "./navigation";

test("validates saved fields and removes details for inactive roles and sources", () => {
  const state = parseOnboarding({
    step: 2, completed: false,
    answers: {
      goal: ["share"], role: ["builder"], "product-stage": ["در حال ساخت"],
      "product-name": [" نمونه "], "study-area": ["inactive"], age: ["25-34"],
      source: ["search"], "source-details": ["inactive"], "custom-field": ["فین تک", "فین‌تک"],
      email: ["not part of the form"],
    },
  });
  assert.deepEqual(state, {
    step: 2, completed: false,
    answers: {
      goal: ["share"], role: ["builder"], "product-stage": ["در حال ساخت"],
      "product-name": ["نمونه"], age: ["25-34"], source: ["search"], "custom-field": ["فین‌تک"],
    },
  });
});

test("allows optional answers and rejects invalid stage, excessive roles and unsafe links", () => {
  assert.deepEqual(parseOnboarding({ answers: {}, step: 2, completed: true }), { answers: {}, step: 2, completed: true });
  assert.equal(parseOnboarding({ answers: {}, step: 3, completed: true }), null);
  assert.equal(parseOnboarding({ answers: { role: ["builder", "student", "professor"] }, step: 1, completed: false }), null);
  assert.equal(parseOnboarding({ answers: { role: ["freelance"], portfolio: ["javascript:alert(1)"] }, step: 1, completed: false }), null);
});

test("keeps local destinations after registration and rejects auth loops and external destinations", () => {
  const target = "/products/example?view=notes#details";
  assert.equal(new URL(onboardingHref(target), "https://ravaaj.ir").searchParams.get("next"), target);
  for (const value of ["https://other.example", "//other.example", "/%5cother.example", "/\\other.example", "/onboarding", "/auth2", "/api/me"]) {
    assert.equal(safeOnboardingDestination(value), "/me", value);
  }
});


test("admin profile rows display labels, custom fields and optional role details", () => {
  const rows = describeOnboardingAnswers({
    goal: ["share"], role: ["builder"], field: ["software"], "custom-field": ["فین‌تک"],
    age: ["25-34"], source: ["event"], "source-details": ["رویداد نمونه"],
    "product-stage": ["در حال ساخت"],
  });
  assert.deepEqual(rows.map((row) => [row.key, row.values]), [
    ["goal", ["معرفی محصولم"]],
    ["role", ["سازندهٔ محصول"]],
    ["field", ["توسعهٔ نرم‌افزار", "فین‌تک"]],
    ["age", ["۲۵ تا ۳۴ سال"]],
    ["source", ["دانشگاه یا رویداد"]],
    ["product-stage", ["در حال ساخت"]],
    ["source-details", ["رویداد نمونه"]],
  ]);
  assert.deepEqual(describeOnboardingAnswers({}), []);
});
