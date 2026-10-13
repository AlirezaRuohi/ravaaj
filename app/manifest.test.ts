import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest installs the official transparent Rawag PNG icons", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");
  assert.equal(value.theme_color, "#ffffff");
  assert.equal(value.background_color, "#ffffff");

  assert.deepEqual(icons, [
    {
      src: "/icons/rawag-pwa-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/rawag-pwa-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/rawag-pwa-maskable-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ]);

  assert.equal(icons.filter((icon) => icon.purpose === "any").length, 2);
  assert.equal(icons.filter((icon) => icon.purpose === "maskable").length, 1);
  assert.equal(icons.every((icon) => icon.type === "image/png"), true);
  assert.equal(icons.some((icon) => /\.webp$|\.svg$/.test(String(icon.src))), false);
  assert.equal(icons.some((icon) => String(icon.src).includes("/api/pwa-icon/")), false);
});
