import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");

test("push artwork stays on the existing PNG logo, not the opaque PWA SVG", () => {
  const sw = read("app/sw.js/route.ts");
  const worker = read("lib/notifications/worker.ts");
  const subscriptions = read("lib/notifications/push-subscriptions.ts");
  const manifest = read("app/manifest.ts");
  for (const source of [sw, worker, subscriptions]) {
    assert.match(source, /icon:\s*"\/images\/brand\/pwa-512\.png"/);
    assert.match(source, /badge:\s*"\/images\/brand\/pwa-512\.png"/);
    assert.doesNotMatch(source, /badge:\s*"\/icons\/ravaj-pwa\.svg"/);
  }
  assert.match(sw, /rawag-public-v8/);
  assert.match(manifest, /"image\/png"/);
  const png = readFileSync(new URL("../../public/images/brand/pwa-512.png", import.meta.url));
  assert.deepEqual(png.subarray(0,8), Buffer.from([137,80,78,71,13,10,26,10]));
});
