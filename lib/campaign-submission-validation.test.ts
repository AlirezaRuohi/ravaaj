import assert from "node:assert/strict";
import test from "node:test";
import { validateCampaignSubmission } from "./campaign-submission-validation";

const validCampaign = {
  title: "همراهی برای ساخت ابزار مدیریت سفارش",
  description: "این همراهی برای ساخت و عرضه یک ابزار کاربردی با مشارکت کاربران طراحی شده است.",
  category: "ابزار دیجیتال",
  stage: "prototype",
  campaignType: "pre-access",
  fundingModel: "keep-what-you-raise",
  durationDays: 30,
  targetAmount: 10_000,
  rewards: [{ title: "دسترسی زودهنگام", amount: 10_000, kind: "access", deliveryDaysAfterEnd: 14 }],
};

test("accepts a valid campaign submission", () => {
  assert.deepEqual(validateCampaignSubmission(validCampaign, { requireBase: true }), []);
});

test("requires bounded campaign title and description", () => {
  assert.equal(validateCampaignSubmission({ ...validCampaign, title: "الف" }, { requireBase: true })[0]?.field, "title");
  assert.equal(validateCampaignSubmission({ ...validCampaign, description: "کوتاه" }, { requireBase: true })[0]?.field, "description");
  assert.equal(validateCampaignSubmission({ ...validCampaign, title: "عنوان".repeat(30) })[0]?.field, "title");
});

test("rejects invalid campaign slugs, enums and duration values", () => {
  assert.equal(validateCampaignSubmission({ slug: "bad_slug" })[0]?.field, "slug");
  assert.equal(validateCampaignSubmission({ campaignType: "unknown" })[0]?.field, "campaignType");
  assert.equal(validateCampaignSubmission({ fundingModel: "unknown" })[0]?.field, "fundingModel");
  assert.equal(validateCampaignSubmission({ durationDays: 90 })[0]?.field, "durationDays");
});

test("validates campaign audience and reward collection limits", () => {
  assert.equal(validateCampaignSubmission({ suitableFor: Array.from({ length: 9 }, () => "مخاطب") })[0]?.field, "suitableFor");
  assert.equal(validateCampaignSubmission({ rewards: [{ title: "سطح", amount: "ده هزار", kind: "access" }] })[0]?.field, "rewards");
  assert.equal(validateCampaignSubmission({ rewards: Array.from({ length: 21 }, () => ({ title: "سطح", amount: 10_000, kind: "access" })) })[0]?.field, "rewards");
});

test("validates public campaign video links", () => {
  assert.equal(validateCampaignSubmission({ videoUrl: "javascript:alert(1)" })[0]?.field, "videoUrl");
  assert.deepEqual(validateCampaignSubmission({ videoUrl: "https://example.com/video" }), []);
});

test("validates campaign amounts as integers within their configured ranges", () => {
  assert.equal(validateCampaignSubmission({ targetAmount: -1000 })[0]?.field, "targetAmount");
  assert.equal(validateCampaignSubmission({ targetAmount: "10,000 تومان" })[0]?.field, "targetAmount");
  assert.deepEqual(validateCampaignSubmission({ targetAmount: "۱۰٬۰۰۰" }), []);
  assert.deepEqual(validateCampaignSubmission({ targetAmount: "10,000" }), []);
  for (const malformed of ["10,00", "1,,000", "10 000", "10,000٬000", "1,2,3"]) {
    assert.equal(validateCampaignSubmission({ targetAmount: malformed })[0]?.field, "targetAmount", malformed);
  }
  assert.equal(validateCampaignSubmission({
    rewards: [{ title: "سطح", amount: "1,2,3", kind: "access" }],
  })[0]?.field, "rewards");
});
test("rejects coerced campaign identifiers, malformed workspace ids and non-ISO delivery dates", () => {
  assert.equal(validateCampaignSubmission({ slug: 123 })[0]?.field, "slug");
  assert.equal(validateCampaignSubmission({ ownerWorkspaceId: " workspace-1 " })[0]?.field, "ownerWorkspaceId");
  assert.equal(validateCampaignSubmission({ ownerWorkspaceId: "workspace\u0000id" })[0]?.field, "ownerWorkspaceId");
  assert.equal(validateCampaignSubmission({ deliveryDate: "01/11/2026" })[0]?.field, "deliveryDate");
  assert.deepEqual(validateCampaignSubmission({ deliveryDate: "2026-11-01" }), []);
});
