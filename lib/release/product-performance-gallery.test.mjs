import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../../components/products/RavajProductDetailPage.tsx", import.meta.url), "utf8");

test("first product gallery slide is an eager high-priority responsive LCP candidate", () => {
  assert.match(source, /loading=\{index === 0 \? "eager" : "lazy"\}/);
  assert.match(source, /fetchPriority=\{index === 0 \? "high" : "auto"\}/);
  assert.match(source, /sizes="\(max-width: 640px\) 100vw/);
  assert.match(source, /optimizeManagedMedia/);
});

test("interactive lightbox is lazy-loaded only after a user opens it", () => {
  assert.match(source, /const LazyImageLightbox = dynamic\(/);
  assert.match(source, /\{ ssr: false \}/);
  assert.match(source, /lightboxIndex !== null \? \(/);
  assert.doesNotMatch(source, /<ImageLightbox\b/);
});
