import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest exposes static installable Rawag icons", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");

  const requiredIcons = [
    {
      src: "/icons/pwa-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/pwa-192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "maskable",
    },
    {
      src: "/icons/pwa-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/pwa-512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ];

  assert.equal(icons.length, requiredIcons.length);

  for (const required of requiredIcons) {
    assert.ok(
      icons.some(
        (icon) =>
          icon.src === required.src &&
          icon.sizes === required.sizes &&
          icon.type === required.type &&
          icon.purpose === required.purpose,
      ),
      `Missing required manifest icon: ${required.src}`,
    );
  }
});
