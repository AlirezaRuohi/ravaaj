import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("pending labels reserve all idle, active, retry and pending text before a click", () => {
  const source = read("components/ui/StableActionLabel.tsx");
  assert.match(source, /\[label, \.\.\.alternatives\]\.map/);
  assert.match(source, /<ReservedLabel>/);
  assert.match(source, /pendingLabel\}<span className=\{styles\.dots\}/);
  assert.match(source, /min-w-0 max-w-full/);
  assert.match(source, /truncate/);
  assert.match(source, /aria-live="polite"/);
});

test("dots appear in sequence within a reserved fixed-width slot and honor reduced motion", () => {
  const css = read("components/ui/StableActionLabel.module.css");
  assert.match(css, /width: 1\.5em;/);
  assert.match(css, /flex: none;/);
  assert.match(css, /direction: rtl;/);
  assert.match(css, /dotOne/);
  assert.match(css, /dotTwo/);
  assert.match(css, /dotThree/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none/);
});

test("public interaction buttons use stable pending labels in every entry point", () => {
  const expected = [
    ["app/hamrahi/HamrahiListClient.tsx", 2],
    ["app/hamrahi/[slug]/HamrahiDetailClient.tsx", 2],
    ["app/needs/NeedsListClient.tsx", 1],
    ["app/needs/[slug]/NeedDetailsClient.tsx", 5],
    ["app/products/ProductListClient.tsx", 1],
    ["components/products/InteractionButtons.tsx", 1],
    ["components/products/RavajProductDetailPage.tsx", 1],
  ];
  for (const [file, count] of expected) {
    const source = read(file);
    assert.match(source, /import \{ StableActionLabel \}/);
    assert.equal(source.match(/<StableActionLabel\b/g)?.length, count, file);
    assert.doesNotMatch(source, /pendingLabel="[^"]*…"/);
  }
});
