import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("launch guide no longer appears as a landing hero CTA or primary landing item", () => {
  const banner = readFileSync("components/Banner/banner.tsx", "utf8");
  const home = readFileSync("app/page.tsx", "utf8");
  assert.doesNotMatch(banner, /<Link href="\/launch"/);
  assert.doesNotMatch(home, /name: "راهنمای لانچ و رشد استارتاپ"/);
});

test("launch guide page and footer navigation remain available", () => {
  const launch = readFileSync("app/launch/page.tsx", "utf8");
  const footer = readFileSync("components/layout/Footer.tsx", "utf8");
  assert.match(launch, /const PAGE_PATH = "\/launch"/);
  assert.match(footer, /href="\/launch"/);
});
