import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("public external links keep clean labels and attach Ravaaj referral attribution", async () => {
  const util = await read("lib/links/public-external-link.ts");
  const component = await read("components/shared/PublicExternalValue.tsx");

  assert.ok(util.includes('url.searchParams.set("utm_source", "ravaaj.ir")'));
  assert.ok(util.includes('url.searchParams.set("utm_medium", "referral")'));
  assert.ok(util.includes('ravaaj_${options.entityType ?? "generic"}_detail'));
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

test("need outbound demo and reference links carry Ravaaj referral attribution", async () => {
  const need = await read("app/needs/[slug]/NeedDetailsClient.tsx");

  assert.ok(need.includes('withRawagReferral(need.demoUrl, { entityType: "need"'));
  assert.ok(need.includes('withRawagReferral(need.referenceUrl, { entityType: "need"'));
});

test("outbound product referrals use the new domain and preserve the partner site", async () => {
  const { withRawagReferral } = await import("../links/public-external-link.ts");
  const href = withRawagReferral("https://partner.example/showcase?a=1#details", {
    entityType: "product",
    entitySlug: "hello",
    placement: "primary_cta",
  });
  const parsed = new URL(href);
  assert.equal(parsed.origin, "https://partner.example");
  assert.equal(parsed.pathname, "/showcase");
  assert.equal(parsed.searchParams.get("a"), "1");
  assert.equal(parsed.hash, "#details");
  assert.equal(parsed.searchParams.get("utm_source"), "ravaaj.ir");
  assert.equal(parsed.searchParams.get("utm_medium"), "referral");
  assert.equal(parsed.searchParams.get("utm_campaign"), "ravaaj_product_detail");
  assert.equal(parsed.searchParams.get("utm_content"), "primary_cta");
  assert.equal(parsed.searchParams.get("ravaaj_entity"), "hello");
  assert.equal(parsed.searchParams.has("rawag_entity"), false);

  for (const url of ["https://www.ravaaj.ir/products/example", "https://rawag.ir/products/legacy"]) {
    assert.equal(withRawagReferral(url, { entityType: "product" }), url);
  }
});
