import assert from "node:assert/strict";
import test from "node:test";
import { firstMediaUrl } from "@/lib/search/media-url";

test("missing or invalid search result media returns null without unbounded recursion", () => {
  for (const value of [null, undefined, {}, [], 0, 123, false, true, "", "   ", { image: undefined }, { cover: null }, { gallery: [] }, { image: {} }, { coverImage: { image: undefined } }]) {
    assert.equal(firstMediaUrl(value), null);
  }
});

test("legacy media strings, arrays and nested image keys remain supported", () => {
  assert.equal(firstMediaUrl(" /media/product.webp "), "/media/product.webp");
  assert.equal(firstMediaUrl([{ image: null }, { src: " https://cdn.example.com/cover.png " }]), "https://cdn.example.com/cover.png");
  assert.equal(firstMediaUrl({ image: { url: "" }, coverImage: { image: { src: "/images/preview.webp" } } }), "/images/preview.webp");
  assert.equal(firstMediaUrl({ image: null, cover: "/assets/fallback.png" }), "/assets/fallback.png");
});

test("cyclic and excessively deep malformed structures cannot overflow the stack", () => {
  const cyclic: { image?: unknown; cover?: string } = {};
  cyclic.image = cyclic;
  cyclic.cover = "/safe-cover.webp";
  assert.equal(firstMediaUrl(cyclic), "/safe-cover.webp");

  const nested: { image?: unknown } = {};
  let node = nested;
  for (let depth = 0; depth < 15000; depth += 1) {
    const next: { image?: unknown } = {};
    node.image = next;
    node = next;
  }
  node.image = "/unreachable.webp";
  assert.equal(firstMediaUrl(nested), null);

  assert.equal(firstMediaUrl([{ image: null }, { posterUrl: "/another-cover.webp" }]), "/another-cover.webp");
});
