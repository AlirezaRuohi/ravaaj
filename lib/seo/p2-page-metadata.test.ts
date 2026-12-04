import assert from "node:assert/strict";
import test from "node:test";
import {
  DISCOVERY_GUIDE_SEO_DESCRIPTION,
  DISCOVERY_GUIDE_SEO_TITLE,
  TERMS_SEO_DESCRIPTION,
  getNeedSeoTitle,
} from "./p2-page-metadata";

const longNeedTitle = "ارتباط مستقیم دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه";

test("editorial and legal descriptions fit the search snippet target", () => {
  assert.ok(DISCOVERY_GUIDE_SEO_TITLE.length >= 30 && DISCOVERY_GUIDE_SEO_TITLE.length <= 60);
  assert.ok(DISCOVERY_GUIDE_SEO_DESCRIPTION.length >= 70 && DISCOVERY_GUIDE_SEO_DESCRIPTION.length <= 160);
  assert.ok(TERMS_SEO_DESCRIPTION.length >= 70 && TERMS_SEO_DESCRIPTION.length <= 160);
});

test("only the known long need title is shortened in metadata", () => {
  const seoTitle = getNeedSeoTitle(longNeedTitle);
  assert.equal(seoTitle, "ارتباط دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه");
  assert.ok(seoTitle.length <= 60);
  assert.equal(getNeedSeoTitle("نیاز جدید کاربر"), "نیاز جدید کاربر");
});
