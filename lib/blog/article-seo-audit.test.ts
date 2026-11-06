import assert from "node:assert/strict";
import test from "node:test";
import { auditArticleSeo } from "./article-seo-audit";

test("SEO audit rewards actionable editorial quality without claiming Google rank", () => {
  const result = auditArticleSeo({
    title: "راهنمای کاربردی برای انتشار بهتر محصول دیجیتال",
    excerpt: "این راهنما با توضیح گام‌های واقعی به سازندگان کمک می‌کند برای انتشار محصول آماده شوند و از خطاهای رایج دوری کنند.",
    seoDescription: "راهنمای عملی ساخت و انتشار محصول دیجیتال؛ از آماده‌سازی صفحه و بازخورد اولیه تا معرفی بهتر به کاربران واقعی و سنجش نتیجه انتشار.",
    richDocument: { type: "doc", content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "آماده‌سازی" }] },
      { type: "paragraph", content: [{ type: "text", text: Array(270).fill("نمونه").join(" ") }] },
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "ارزیابی" }] },
      { type: "paragraph", content: [{ type: "text", text: "محصولات", marks: [{ type: "link", attrs: { href: "/products" } }] }] },
      { type: "image", attrs: { src: "/cover.png", alt: "نمونه کاور" } },
    ] },
  });
  assert.equal(result.score, 100);
  assert.equal(result.internalLinks, 1);
  assert.equal(result.missingImageAlts, 0);
});
test("SEO audit reports missing ALT, thin content, and no internal links", () => {
  const result = auditArticleSeo({
    title: "کوتاه",
    excerpt: "کم",
    richDocument: { type: "doc", content: [
      { type: "paragraph", content: [{ type: "text", text: "خروج", marks: [{ type: "link", attrs: { href: "https://example.com/" } }] }] },
      { type: "image", attrs: { src: "/a.png", alt: "" } },
    ] },
  });
  assert.equal(result.missingImageAlts, 1);
  assert.equal(result.internalLinks, 0);
  assert.ok(result.score < 50);
  assert.ok(result.checks.some((check) => check.id === "images" && !check.passed));
});
