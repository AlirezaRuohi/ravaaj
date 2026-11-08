import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("pending labels do not add invisible or permanent width to centered button content", () => {
  const source = read("components/ui/StableActionLabel.tsx");
  const css = read("components/ui/StableActionLabel.module.css");
  assert.doesNotMatch(source, /<ReservedLabel|alternatives\.map|\[label, \.\.\.alternatives\]/);
  assert.match(source, /inline-flex min-w-0 max-w-full/);
  assert.match(source, /whitespace-nowrap/);
  assert.match(source, /min-w-0 truncate/);
  assert.match(source, /aria-label=\{pending \? pendingLabel : label\}/);
  assert.match(source, /aria-live="polite"/);
  assert.match(css, /position:\s*absolute;/);
  assert.match(css, /inset-inline-end:\s*0;/);
  assert.match(css, /transform:\s*translate\(-100%, -50%\)/);
  assert.doesNotMatch(css, /flex:\s*none;/);
});

test("pending dots are three fixed-size RTL steps with reduced-motion support", () => {
  const source = read("components/ui/StableActionLabel.tsx");
  const css = read("components/ui/StableActionLabel.module.css");
  assert.match(source, /styles\.dots\} \$\{pending \? "" : "invisible"\}/);
  assert.equal(source.match(/<span className=\{styles\.dot\}>\.<\/span>/g)?.length, 3);
  assert.match(css, /width: 1\.5em;/);
  assert.match(css, /direction: rtl;/);
  assert.match(css, /dotOne/);
  assert.match(css, /dotTwo/);
  assert.match(css, /dotThree/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /animation: none/);
});

test("product, need and hamrahi action buttons share the corrected component", () => {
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
  }
});

test("icon and text are centered together without grid columns", () => {
  const direct = [
    ["components/products/InteractionButtons.tsx", "group relative inline-flex h-11"],
    ["app/products/ProductListClient.tsx", "ravaj-support-button ravaj-action-button flex h-11"],
    ["app/needs/NeedsListClient.tsx", "group/support flex h-11"],
    ["app/hamrahi/HamrahiListClient.tsx", "inline-flex h-12"],
    ["components/products/RavajProductDetailPage.tsx", "group relative inline-flex h-14"],
  ];
  for (const [file, expected] of direct) {
    const source = read(file);
    assert.ok(source.includes(expected), file);
    assert.ok(!source.includes("grid-cols-[minmax(1.25rem,1fr)_minmax(0,max-content)"), file);
    assert.ok(!source.includes('className="justify-self-center"'), file);
    assert.ok(source.includes("items-center justify-center gap-"), file);
  }
  for (const file of ["app/needs/[slug]/NeedDetailsClient.tsx", "app/hamrahi/[slug]/HamrahiDetailClient.tsx"]) {
    const source = read(file);
    assert.ok(source.includes('"inline-flex"'), file);
    assert.ok(!source.includes("grid-cols-[minmax(1.25rem,1fr)"), file);
    assert.ok(source.includes('centerActionLabel ? "overflow-visible" : "overflow-hidden"'), file);
  }
});

test("pending dots do not contribute to the icon and label flex width", () => {
  const css = read("components/ui/StableActionLabel.module.css");
  const source = read("components/ui/StableActionLabel.tsx");
  assert.ok(css.includes("position: absolute"), "dots must be absolute");
  assert.ok(css.includes("inset-inline-end: 0"), "RTL dot anchoring must be maintained");
  assert.ok(css.includes("width: 1.5em"), "all three dots have a fixed slot");
  assert.ok(source.includes('pending ? "" : "invisible"'), "pending must only toggle visibility");
  assert.ok(source.includes("min-w-0 truncate"), "long labels must truncate");
});
