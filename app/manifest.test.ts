import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest uses a dedicated launcher icon without changing the shared Rawag logo", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");

  assert.deepEqual(icons, [
    {
      src: "/icons/ravaj-pwa.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "maskable",
    },
    {
      src: "/icons/ravaj.ico",
      sizes: "any",
      type: "image/x-icon",
      purpose: "any",
    },
  ]);

  assert.equal(icons.filter((icon) => icon.purpose === "maskable").length, 1);
  assert.equal(icons.filter((icon) => icon.purpose === "any").length, 1);
  assert.equal(icons.some((icon) => icon.src === "/icons/ravaj.svg"), false);
  assert.equal(icons.some((icon) => icon.src === "/icons/ravaj-pwa.svg"), true);
  assert.equal(icons.some((icon) => String(icon.src).includes("/api/pwa-icon/")), false);
});
