import test from "node:test";
import assert from "node:assert/strict";
import { declaredProductUrl, directoryProductMarkup } from "./directory-product-markup";

const officialUrl = "https://example.com/product";
test("unpriced listings do not advertise rich-result offers", () => {
  for (const kind of ["saas", "app", "website", "physical", "service"]) {
    assert.deepEqual(directoryProductMarkup({ kind, officialUrl }), { "@type": "Thing" });
  }
});
test("only explicit single physical-product prices produce Product and Offer", () => {
  assert.deepEqual(directoryProductMarkup({ kind: "physical", officialUrl, productInfo: [{ label: "قیمت", value: "100000 IRR" }] }), {
    "@type": "Product", offers: { "@type": "Offer", price: 100000, priceCurrency: "IRR", url: officialUrl },
  });
});
test("ambiguous, zero, subscription, and unsupported prices remain generic", () => {
  for (const value of ["رایگان", "پلن رایگان", "0 IRR", "100 تومان", "100", "از 100 USD", "100 USD/month", "1e5 IRR", "-10 USD"]) {
    assert.deepEqual(directoryProductMarkup({ kind: "physical", officialUrl, productInfo: [{ label: "قیمت", value }] }), { "@type": "Thing" });
  }
  assert.deepEqual(directoryProductMarkup({ kind: "saas", officialUrl, productInfo: [{ label: "قیمت", value: "10 USD" }] }), { "@type": "Thing" });
  assert.deepEqual(directoryProductMarkup({ kind: "physical", officialUrl, productInfo: [{ label: "قیمت", value: "10 USD" }, { label: "توضیح قیمت", value: "ماهانه" }] }), { "@type": "Thing" });
});
test("external source URLs must be absolute HTTP(S) without credentials", () => {
  for (const value of ["javascript:alert(1)", "/relative", "https://user:pass@example.com", "data:text/html,hi", ""]) assert.equal(declaredProductUrl(value), undefined);
  assert.equal(declaredProductUrl(officialUrl), officialUrl);
  assert.deepEqual(directoryProductMarkup({ kind: "physical", officialUrl: "javascript:alert(1)", productInfo: [{ label: "قیمت", value: "10 USD" }] }), { "@type": "Thing" });
});
