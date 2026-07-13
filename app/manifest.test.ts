import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest exposes installable Rawag icons", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");
  assert.ok(icons.some((icon) => icon.sizes === "192x192" && icon.type === "image/png"));
  assert.ok(icons.some((icon) => icon.sizes === "512x512" && String(icon.purpose).includes("maskable")));
});

test("PWA PNG files have the dimensions declared in the manifest", () => {
  const dimensions = (name: string) => {
    const bytes = readFileSync(new URL(name, import.meta.url));
    assert.equal(bytes.subarray(1, 4).toString("ascii"), "PNG");
    return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
  };

  assert.deepEqual(dimensions("./icon1.png"), [192, 192]);
  assert.deepEqual(dimensions("./icon.png"), [512, 512]);
  assert.deepEqual(dimensions("./apple-icon.png"), [180, 180]);
});
