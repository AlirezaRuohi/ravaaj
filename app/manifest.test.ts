import assert from "node:assert/strict";
import test from "node:test";
import manifest from "./manifest";

test("PWA manifest uses official Rawag branding for install and maskable icons", () => {
  const value = manifest();
  const icons = value.icons ?? [];

  assert.equal(value.start_url, "/");
  assert.equal(value.scope, "/");
  assert.equal(value.display, "standalone");
  assert.equal(value.lang, "fa");
  assert.equal(value.dir, "rtl");

  assert.deepEqual(icons, [
    {
      src: "/icons/ravaj-logo-750.png",
      sizes: "750x750",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/icons/ravaj.svg",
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

  assert.equal(icons.filter((icon) => icon.purpose === "any").length, 2);
  assert.equal(icons.filter((icon) => icon.purpose === "maskable").length, 1);
  assert.equal(icons.some((icon) => icon.src === "/icons/ravaj.svg"), true);
  assert.equal(icons.some((icon) => String(icon.src).includes("/api/pwa-icon/")), false);
});
