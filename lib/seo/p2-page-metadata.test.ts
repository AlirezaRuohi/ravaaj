import assert from "node:assert/strict";
import test from "node:test";
import { DISCOVERY_GUIDE_SEO_DESCRIPTION, DISCOVERY_GUIDE_SEO_TITLE, TERMS_SEO_DESCRIPTION, getNeedSeoTitle } from "./p2-page-metadata";

test("existing guide and terms metadata fit useful snippet lengths", () => {
  assert.ok(DISCOVERY_GUIDE_SEO_TITLE.length <= 60);
  assert.ok(DISCOVERY_GUIDE_SEO_DESCRIPTION.length >= 90 && DISCOVERY_GUIDE_SEO_DESCRIPTION.length <= 160);
  assert.ok(TERMS_SEO_DESCRIPTION.length >= 90 && TERMS_SEO_DESCRIPTION.length <= 160);
});

test("long need titles are shortened without changing their intent", () => {
  assert.equal(getNeedSeoTitle("ارتباط مستقیم دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه"), "ارتباط دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه");
  assert.equal(getNeedSeoTitle("نیاز به طراحی سایت فروشگاهی"), "نیاز به طراحی سایت فروشگاهی");
});
