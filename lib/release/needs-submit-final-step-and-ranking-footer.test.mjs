import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const footer = readFileSync(new URL("../../components/layout/Footer.tsx", import.meta.url), "utf8");
const form = readFileSync(new URL("../../components/needs/NeedSubmitForm.tsx", import.meta.url), "utf8");
const submissionPolicy = readFileSync(new URL("../needs/submission-policy.ts", import.meta.url), "utf8");
const api = readFileSync(new URL("../../app/api/needs/route.ts", import.meta.url), "utf8");

test("footer ranking links to dedicated ranking route, never a search sort", () => {
  assert.match(footer, /label: "رتبه‌بندی‌ها", href: "\/ranking"/);
  assert.doesNotMatch(footer, /label: "رتبه‌بندی‌ها", href: "\/search/);
});

test("continuing from evaluation always navigates to cover/review, never submits", () => {
  assert.match(form, /title: "کاور و ارسال"/);
  assert.match(form, /function goNext\(\) \{[\s\S]*?changeStep\(step \+ 1\)/);
  assert.match(form, /step < STEPS\.length - 1 \? \([\s\S]*?type="button"[\s\S]*?onClick=\{goNext\}/);
  assert.match(form, /step >= STEPS\.length - 1 \|\| isSubmitting \|\| isUploading/);
});

test("final submission requires a user-confirmed review of image and content", () => {
  assert.match(form, /type="checkbox"[\s\S]*?checked=\{finalReviewConfirmed\}/);
  assert.match(form, /if \(!finalReviewConfirmed \|\| isUploading\)/);
  assert.match(form, /disabled=\{isSubmitting \|\| isUploading \|\| !finalReviewConfirmed/);
  assert.match(form, /data-submit-intent="final"/);
  assert.match(form, /if \(targetStep !== step\) setFinalReviewConfirmed\(false\)/);
  assert.match(form, /setFinalReviewConfirmed\(false\);\n    submissionKeyRef/);
  assert.match(submissionPolicy, /state\.step === state\.finalStep/);
  assert.match(submissionPolicy, /state\.submitIntent === "final"/);
  assert.match(api, /"Idempotency-Key"|submissionPayloadHash/);
});
