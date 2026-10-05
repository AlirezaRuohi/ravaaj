import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("public external links keep clean labels and attach Rawag referral attribution", async () => {
  const util = await read("lib/links/public-external-link.ts");
  const component = await read("components/shared/PublicExternalValue.tsx");

  assert.ok(util.includes('url.searchParams.set("utm_source", "rawag")'));
  assert.ok(util.includes('url.searchParams.set("utm_medium", "referral")'));
  assert.ok(util.includes('rawag_${options.entityType ?? "generic"}_detail'));
  assert.ok(util.includes('.replace(/^https?:\\/\\//i, "")'));
  assert.ok(util.includes('.replace(/\\/+$/, "")'));
  assert.ok(component.includes("instagram:"));
  assert.ok(component.includes("telegram:"));
  assert.ok(component.includes("whatsapp:"));
  assert.ok(component.includes("x:"));
  assert.ok(component.includes('kind === "email"'));
  assert.ok(component.includes("group-hover/publicLink:scale-x-100"));
});

test("product public detail uses smart external rendering for website, email and social rows", async () => {
  const product = await read("components/products/RavajProductDetailPage.tsx");

  assert.ok(product.includes("<PublicExternalValue"));
  assert.ok(product.includes('item.label === "ایمیل"'));
  assert.ok(product.includes('item.label.startsWith("شبکه اجتماعی")'));
  assert.ok(product.includes('item.label.includes("لینک")'));
  assert.ok(product.includes('entityType: "product"'));
  assert.ok(product.includes('placement: "badge_link"'));
});

test("need outbound demo and reference links carry Rawag referral attribution", async () => {
  const need = await read("app/needs/[slug]/NeedDetailsClient.tsx");

  assert.ok(need.includes('withRawagReferral(need.demoUrl, { entityType: "need"'));
  assert.ok(need.includes('withRawagReferral(need.referenceUrl, { entityType: "need"'));
});
