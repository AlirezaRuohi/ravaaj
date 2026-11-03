import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("dashboard toast vertically centers title, icons and dismiss button", () => {
  const source = readFileSync("components/dashboard/DashboardToast.tsx", "utf8");
  assert.ok(source.includes('className={cn("flex items-center", compact ? "gap-2" : "min-h-12 gap-3")}'));
  assert.ok(source.includes("flex min-w-0 flex-col justify-center text-right"));
  assert.ok(source.includes('compact ? "flex-none" : "flex-1"'));
  assert.ok(source.includes('compact ? "min-h-8" : "min-h-10"'));
  assert.doesNotMatch(source, /className=\{cn\("flex items-start", compact \?/);
  assert.match(source, /aria-label="بستن پیام"/);
  assert.match(source, /toast\.description \? <p/);
});
