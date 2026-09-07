import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const publicHeader = fs.readFileSync("components/layout/PublicHeader.tsx", "utf8");
const publicHeaderStyles = fs.readFileSync("components/layout/PublicHeader.module.css", "utf8");
const statusBadge = fs.readFileSync("components/status/ServiceStatusBadge.tsx", "utf8");

test("public header keeps personal account identity out of public chrome", () => {
  assert.match(publicHeader, /PublicHeader\.module\.css/);
  assert.match(publicHeader, /styles\.publicHeader/);
  assert.match(publicHeaderStyles, /a\[aria-label="داشبورد من"\] > :first-child/);
  assert.match(publicHeaderStyles, /a\[aria-label="داشبورد من"\] strong/);
  assert.match(publicHeaderStyles, /#ravaj-mobile-menu a\[href="\/me"\] strong/);
});

test("degraded public status uses the established user-facing copy", () => {
  assert.match(statusBadge, /اختلال جزئی در سرویس‌ها/);
  assert.doesNotMatch(statusBadge, /چند سرویس نیاز به بررسی دارد/);
});
