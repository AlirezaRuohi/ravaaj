import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest separates install-prompt and launcher artwork", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");

  assert.deepEqual(icons, [
    {
      src: "/icons/ravaj-install.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "any",
    },
    {
      src: "/icons/ravaj-pwa.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "maskable",
    },
  ]);

  assert.equal(icons.filter((icon) => icon.purpose === "any").length, 1);
  assert.equal(icons.filter((icon) => icon.purpose === "maskable").length, 1);
  assert.equal(icons.some((icon) => icon.src === "/icons/ravaj.svg"), false);
  assert.equal(icons.some((icon) => String(icon.src).includes("/api/pwa-icon/")), false);
});
