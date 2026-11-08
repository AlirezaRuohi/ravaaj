import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const detail = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
const community = read("components/hamrahi/CampaignCommunitySections.tsx");
const campaigns = read("lib/data/campaigns.ts");

test("public hamrahi detail keeps FAQ records private while retaining the pre-support facts section", () => {
  assert.match(detail, /<QuestionsSection[^>]*isOwner=\{false\}[^>]*showFaqContent=\{false\}/);
  assert.match(community, /showFaqContent \? \(loading \?/);
  assert.match(community, /showFaqContent \? <span[^>]*>.*پرسش‌های متداول/s);
  assert.match(campaigns, /const canManageFaq = Boolean\(isAdmin \|\| \(userId && c && await canManageCampaignEntity\(c, userId\)\)\)/);
  assert.match(campaigns, /faq: canManageFaq \?/);
});

test("hamrahi media summary and controls omit media types whose count is zero", () => {
  assert.match(detail, /const hasBothMediaTypes = hasImages && hasVideos/);
  assert.match(detail, /hasImages\s*\? `\$\{galleryStats\.images\.toLocaleString\("fa-IR"\)\} تصویر`/);
  assert.match(detail, /hasVideos\s*\? `\$\{galleryStats\.videos\.toLocaleString\("fa-IR"\)\} ویدیو`/);
  assert.match(detail, /\{hasBothMediaTypes \? \(/);
  assert.doesNotMatch(detail, /galleryStats\.images \|\| galleryStats\.videos \? `\$\{galleryStats\.images[^\n]+تصویر و \$\{galleryStats\.videos[^\n]+ویدیو`/);
});


test("hamrahi empty media state keeps the compact public placeholder", () => {
  assert.match(detail, />بدون تصویر<\/p>/);
  assert.match(detail, /activeItem\?\.title \?\? "بدون تصویر"/);
  assert.doesNotMatch(detail, /هنوز رسانه‌ای برای این همراهی منتشر نشده/);
  assert.doesNotMatch(detail, /رسانه‌ای ثبت نشده/);
});


test("hamrahi follow-reports CTA opens the updates tab and scrolls to its content", () => {
  assert.match(detail, /<FinalCta title=\{item\.title\} paymentOpen=\{paymentOpen\} hasPackages=\{liveSupportPackages\.length > 0\} onFollowReports=\{\(\) => handleTabClick\("updates"\)\} \/>/);
  assert.match(detail, /دنبال کردن گزارش‌ها<\/AnimatedButton>/);
  assert.match(detail, /<AnimatedButton icon=\{Bell\} variant="ghost" className="w-full" onClick=\{onFollowReports\}>دنبال کردن گزارش‌ها<\/AnimatedButton>/);
  assert.match(detail, /const handleTabClick = \(id: string\) => \{\s*setActiveTab\(id\);[\s\S]*?document\.getElementById\("tab-panel"\)\?\.scrollIntoView/);
  assert.match(detail, /activeTab === "updates" \? <UpdatesSection slug=\{slug\} isOwner=\{false\} \/>/);
  assert.doesNotMatch(detail, /onClick=\{\(\) => scrollTo\("tab-panel"\)\}>دنبال کردن گزارش‌ها/);
});
