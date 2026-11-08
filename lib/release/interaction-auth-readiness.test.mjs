import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const hook = read("lib/hooks/useEntityInteraction.ts");
const hamrahiDetail = read("app/hamrahi/[slug]/HamrahiDetailClient.tsx");
const hamrahiList = read("app/hamrahi/HamrahiListClient.tsx");
const needList = read("app/needs/NeedsListClient.tsx");
const needDetail = read("app/needs/[slug]/NeedDetailsClient.tsx");
const productList = read("app/products/ProductListClient.tsx");

test("unresolved sessions cannot be treated as confirmed guests", () => {
  assert.match(hook, /type InteractionLoadStatus = "loading" \| "ready" \| "error"/);
  assert.match(hook, /hasSeededAuth = Boolean\(init\?\.skipFetch && seededState && typeof seededLoggedIn === "boolean"\)/);
  assert.match(hook, /hasSeededAuth \? "ready" : "loading"/);
  assert.match(hook, /status !== "ready" \|\| pending !== ""/);
  assert.match(hook, /cache: "no-store"/);
  assert.match(hook, /typeof data\.loggedIn !== "boolean" \|\| !data\.state/);
  assert.match(hook, /setStatus\("error"\)/);
  assert.match(hook, /setStatus\("ready"\)/);
});

test("only the server 401 redirects to login and remembers the action", () => {
  assert.match(hook, /if \(res\.status === 401\) \{/);
  assert.match(hook, /localStorage\.setItem\(PENDING_KEY/);
  assert.match(hook, /window\.location\.assign/);
  assert.match(hook, /if \(status !== "ready" \|\| !loggedIn\) return;/);
  assert.match(hook, /scheduleEffectTask\(\(\) => void toggle\(intent\.type\)\)/);
});

test("campaign, need, and product actions wait for resolved auth", () => {
  for (const [name, source] of [
    ["hamrahi detail", hamrahiDetail],
    ["hamrahi list", hamrahiList],
    ["need list", needList],
    ["need detail", needDetail],
    ["product list", productList],
  ]) {
    assert.match(source, /interaction\.status === "loading"/, name + " needs loading UI");
    assert.match(source, /interaction\.interactionReady/, name + " needs readiness gate");
    assert.match(source, /interaction\.retry\(\)/, name + " needs retry on failure");
  }
  assert.doesNotMatch(hamrahiList, /if \(!interaction\.loggedIn\)/);
  assert.doesNotMatch(hamrahiDetail, /if \(!interaction\.loggedIn\)/);
  assert.doesNotMatch(needList, /if \(!interaction\.loggedIn\)/);
  assert.doesNotMatch(productList, /if \(!interaction\.loggedIn\)/);
  assert.match(needDetail, /if \(!interaction\.interactionReady\) return;\s*if \(!interaction\.loggedIn\)/);
});

test("need detail buttons actually support disabled during session loading", () => {
  assert.match(needDetail, /function AnimatedButton\(/);
  assert.match(needDetail, /disabled = false/);
  assert.match(needDetail, /disabled\?: boolean/);
  assert.match(needDetail, /<button\s+type="button"\s+onClick=\{onClick\}\s+disabled=\{disabled\}/);
});
