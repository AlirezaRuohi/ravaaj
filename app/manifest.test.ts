import assert from "node:assert/strict";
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

  const requiredIcons = [
    {
      src: "/icons/ravaj.ico",
      sizes: "any",
      type: "image/x-icon",
      purpose: "any",
    },
    {
      src: "/icons/ravaj.svg",
      sizes: "any",
      type: "image/svg+xml",
      purpose: "any",
    },
    {
      src: "/api/pwa-icon/192",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/api/pwa-icon/512",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/api/pwa-icon/512?maskable=1",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ];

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
