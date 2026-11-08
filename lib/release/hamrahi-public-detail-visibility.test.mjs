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


test("hamrahi follow-reports CTA animates to the panel before opening updates", () => {
  assert.match(detail, /<FinalCta title=\{item\.title\} paymentOpen=\{paymentOpen\} hasPackages=\{liveSupportPackages\.length > 0\} onFollowReports=\{handleFollowReports\} \/>/);
  assert.match(detail, /<AnimatedButton icon=\{Bell\} variant="ghost" className="w-full" onClick=\{onFollowReports\}>دنبال کردن گزارش‌ها<\/AnimatedButton>/);
  const scrollHandler = detail.split("const handleFollowReports = () => {")[1]?.split("const handleShare = async () => {")[0] ?? "";
  assert.ok(scrollHandler, "follow-reports handler should exist");
  assert.match(scrollHandler, /window\.requestAnimationFrame\(animate\)/);
  assert.match(scrollHandler, /window\.scrollTo\(\{ top: startY \+ distance \* eased, behavior: "instant" \}\)/);
  assert.match(scrollHandler, /if \(progress < 1\)[\s\S]*?else \{[\s\S]*?setActiveTab\("updates"\)/);
  assert.match(scrollHandler, /prefers-reduced-motion: reduce/);
  assert.match(detail, /activeTab === "updates" \? <UpdatesSection slug=\{slug\} isOwner=\{false\} \/>/);
  assert.doesNotMatch(detail, /onClick=\{\(\) => scrollTo\("tab-panel"\)\}>دنبال کردن گزارش‌ها/);
});
