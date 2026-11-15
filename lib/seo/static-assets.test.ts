import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "@/proxy";

test("font requests skip proxy while protected pages and sensitive auth endpoints retain it", () => {
  for (const url of ["/font/Vazir.woff2", "/font/Vazir-Bold.woff2", "/font/example.ttf"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, url }), false, url);
  }
  for (const url of ["/me", "/admin/products", "/creator/products/new", "/api/auth/verify-otp", "/products"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, url }), true, url);
  }
});

test("offline page and worker precache the same smaller existing brand asset", () => {
  const asset = "/images/brand/pwa-512.png";
  const page = readFileSync("app/offline/page.tsx", "utf8");
  const worker = readFileSync("app/sw.js/route.ts", "utf8");
  assert.ok(page.includes(asset)); assert.ok(worker.includes(asset));
  assert.ok(!page.includes("/icons/ravaj.svg")); assert.ok(!worker.includes("/icons/ravaj.svg"));
  assert.ok(statSync(`public${asset}`).size < statSync("public/icons/ravaj.svg").size / 4);
});
