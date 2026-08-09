import test from "node:test";
import assert from "node:assert/strict";
import {
  campaignDeliveryDateForPublication,
  campaignDeliveryLeadDays,
  campaignInitialFundStatus,
  campaignPaymentsOnPublishEnabled,
} from "./campaign-publication";

test("all-or-nothing funds are held while keep-what-you-raise collects", () => {
  assert.equal(campaignInitialFundStatus("all-or-nothing"), "held");
  assert.equal(campaignInitialFundStatus("keep-what-you-raise"), "collecting");
});

test("scheduled publication respects explicit payment preference", () => {
  assert.equal(campaignPaymentsOnPublishEnabled({}), true);
  assert.equal(campaignPaymentsOnPublishEnabled({ enablePaymentsOnPublish: false }), false);
});

test("delivery dates move with the real publication end date", () => {
  const createdAt = new Date("2026-01-01T00:00:00.000Z");
  const originalEndAt = new Date("2026-01-31T00:00:00.000Z");
  const originalDelivery = new Date("2026-02-10T00:00:00.000Z");
  const leadDays = campaignDeliveryLeadDays(originalDelivery, originalEndAt);
  assert.equal(leadDays, 10);

  const publishedEndAt = new Date("2026-02-20T00:00:00.000Z");
  const next = campaignDeliveryDateForPublication({
    deliveryDate: originalDelivery,
    metadata: { deliveryLeadDays: leadDays },
    createdAt,
    publishedEndAt,
    durationDays: 30,
  });
  assert.equal(next?.toISOString(), "2026-03-02T00:00:00.000Z");
});

import { validateCampaignPublicContent } from "./campaign-public-content";

test("publication rejects placeholder campaign copy and rewards", () => {
  const result = validateCampaignPublicContent({
    title: "test",
    description: "توضیح توضیح توضیح توضیح توضیح توضیح توضیح توضیح توضیح توضیح",
    category: "software",
    image: "/images/campaign.webp",
    refundPolicy: "شرایط بازگشت وجه",
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 1_000_000,
    allowOpenSupport: false,
    rewards: [{ title: "gift", description: "test", amount: 100_000, kind: "digital", deliveryDaysAfterEnd: 7 }],
  });
  assert.equal(result.ok, false);
  assert.match(result.errors.join(" "), /آزمایشی|راهنمای فرم/);
});

test("publication accepts complete public campaign content", () => {
  const result = validateCampaignPublicContent({
    title: "همراهی برای تکمیل ابزار برنامه‌ریزی تیمی",
    summary: "کمک به تکمیل نسخه عمومی ابزار",
    description: "این همراهی برای تکمیل قابلیت‌های مدیریت کار، بهبود تجربه موبایل و آماده‌سازی نسخه عمومی محصول ایجاد شده است. گزارش پیشرفت و زمان‌بندی تحویل نیز به‌صورت شفاف منتشر می‌شود.",
    category: "software",
    image: "/images/campaign.webp",
    suitableFor: [{ id: "audience-1", title: "تیم‌های کوچک", description: "برای تیم‌هایی که می‌خواهند سریع‌تر نسخه اولیه را آزمایش کنند." }],
    suitableForDescription: "این همراهی برای افرادی مناسب است که می‌خواهند در ساخت نسخه اولیه نقش داشته باشند.",
    risks: "ریسک زمان‌بندی با انتشار گزارش‌های دوره‌ای و محدودکردن دامنه نسخه نخست مدیریت می‌شود.",
    refundPolicy: "اگر همراهی به هدف نرسد، پرداخت‌ها طبق فرایند رواج بازپرداخت می‌شوند.",
    campaignType: "reward",
    fundingModel: "keep-what-you-raise",
    targetAmount: 1_000_000,
    allowOpenSupport: false,
    rewards: [{ title: "دسترسی زودهنگام", description: "دسترسی به نسخه عمومی محصول", amount: 100_000, kind: "digital", deliveryDaysAfterEnd: 7 }],
  });
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});
