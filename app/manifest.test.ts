import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest installs the background-free official logo as WebP", () => {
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
      src: "/icons/rawag-mark-192-v3.webp",
      sizes: "192x192",
      type: "image/webp",
      purpose: "any",
    },
    {
      src: "/icons/rawag-mark-512-v3.webp",
      sizes: "512x512",
      type: "image/webp",
      purpose: "any",
    },
    {
      src: "/icons/rawag-maskable-512-v3.webp",
      sizes: "512x512",
      type: "image/webp",
      purpose: "maskable",
    },
  ]);

  assert.equal(icons.filter((icon) => icon.purpose === "any").length, 2);
  assert.equal(icons.filter((icon) => icon.purpose === "maskable").length, 1);
  assert.equal(icons.every((icon) => icon.type === "image/webp"), true);
  assert.equal(icons.some((icon) => /\.png$|\.svg$/.test(String(icon.src))), false);
  assert.equal(icons.some((icon) => String(icon.src).includes("/api/pwa-icon/")), false);
});
