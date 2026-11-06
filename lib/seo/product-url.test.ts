import assert from "node:assert/strict";
import test from "node:test";
import { getCanonicalProductUrl } from "./product-url";
import { getPublicSiteUrl } from "../site-url";
import { productsCollectionStructuredData, withProductsItemList } from "../../app/products/seo-data";

test("product canonical URLs use the official domain and encode Persian slugs", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  try {
    process.env.NEXT_PUBLIC_SITE_URL = "https://rawag.ir";
    assert.equal(
      getCanonicalProductUrl("کوییز آف ترونز"),
      "https://www.ravaaj.ir/products/%DA%A9%D9%88%DB%8C%DB%8C%D8%B2%20%D8%A2%D9%81%20%D8%AA%D8%B1%D9%88%D9%86%D8%B2",
    );
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = previous;
  }
});

test("products collection structured data never falls back to the old rawag domain", () => {
  const canonicalSite = getPublicSiteUrl();
  assert.equal(productsCollectionStructuredData["@graph"][0]["@id"], `${canonicalSite}/products#webpage`);
  const firstNode = productsCollectionStructuredData["@graph"][0];
  assert.ok("url" in firstNode);
  assert.equal(firstNode.url, `${canonicalSite}/products`);
  const schema = JSON.stringify(withProductsItemList([{ name: "کوییز آف ترونز", slug: "کوییز آف ترونز" }]));
  assert.ok(schema.includes(`${canonicalSite}/products/${encodeURIComponent("کوییز آف ترونز")}`));
  assert.ok(!schema.includes("https://rawag.ir/"));
});
