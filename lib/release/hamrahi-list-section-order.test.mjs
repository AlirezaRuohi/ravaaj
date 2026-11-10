import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../app/hamrahi/HamrahiListClient.tsx", import.meta.url), "utf8");
const footerSource = readFileSync(new URL("../../components/layout/Footer.tsx", import.meta.url), "utf8");

test("hamrahi how-it-works section sits directly below the hero", () => {
  const renderStart = source.indexOf('<Hero stats={stats} />');
  const howItWorks = source.indexOf('<HowItWorks />', renderStart);
  const featured = source.indexOf('{featured ? <FeaturedInvitation', renderStart);
  const filters = source.indexOf('<FiltersPanel', renderStart);

  assert.ok(renderStart >= 0, "hamrahi hero should render");
  assert.ok(howItWorks > renderStart, "how-it-works should render after the hero");
  assert.ok(featured > howItWorks, "featured campaign should render after how-it-works");
  assert.ok(filters > howItWorks, "filters should render after how-it-works");
  assert.equal(source.indexOf('<HowItWorks />', howItWorks + 1), -1, "how-it-works should render only once");
  assert.match(source, /function HowItWorks\(\)[\s\S]*?<section id="guide" className="mt-7 md:mt-8">/);
});


test("hamrahi pagination stays quiet when everything fits on one page", () => {
  assert.doesNotMatch(source, /در همین صفحه نمایش داده شده‌اند/);
  assert.match(source, /if \(totalPages <= 1\) return null;/);
});

test("hamrahi hero introduces a new collaboration instead of opening the product registration form", () => {
  const dashboard = readFileSync(new URL("../../app/(dashboard)/me/MeDashboardClient.tsx", import.meta.url), "utf8");
  assert.match(source, /href="\/me\?view=hamrahi-submit"[\s\S]{0,500}محصولم را معرفی کنم/);
  assert.doesNotMatch(source, /href="\/me\?view=product-submit"/);
  assert.match(dashboard, /case "hamrahi-submit":\s*return <CampaignSubmitForm/);
});


test("featured hamrahi card uses its own cover and an honest empty-image state", () => {
  const featured = source.split("function FeaturedInvitation(")[1]?.split("function InvitationCard(")[0] ?? "";
  assert.ok(featured, "featured campaign component must exist");
  assert.match(featured, /src=\{invitation\.image\}/);
  assert.match(featured, /fallback=\{/);
  assert.match(featured, /تصویر این همراهی هنوز ثبت نشده است/);
  assert.doesNotMatch(featured, /src=\{bannerAssets\.featured/);
  assert.doesNotMatch(source, /featured: "\/images\/hamrahi\/featured-banner\.png"/);
});


test("hamrahi invitation CTA is rendered in the footer, not as a standalone page section", () => {
  assert.equal(source.includes("<HamrahiCtaBanner />"), false);
  assert.equal(source.includes("function HamrahiCtaBanner"), false);
  assert.ok(footerSource.includes("{showHamrahiCta ? <FooterHamrahiCta hasTopGap={showCta} /> : null}"));
  assert.ok(footerSource.includes("برای ساختن، رشد دادن یا ادامه مسیرت دنبال همراه می‌گردی؟"));
  assert.ok(footerSource.includes("همراهی‌ات را ثبت کن تا هم‌بنیان‌گذار، هم‌تیمی، مشاور یا هم‌مسیر مناسب را راحت‌تر پیدا کنی"));
  assert.ok(footerSource.includes('href="/me?view=hamrahi-submit"'));
  assert.ok(footerSource.includes('href="/hamrahi#guide"'));
  assert.ok(source.includes('<section id="guide" className="mt-7 md:mt-8">'));
});
