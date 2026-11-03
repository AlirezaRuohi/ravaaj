import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

test("dashboard toast vertically centers title, icons, and dismiss button in compact and detailed notifications", () => {
  const source = readFileSync("components/dashboard/DashboardToast.tsx", "utf8");
  assert.match(source, /className=\{cn\("flex items-center", compact \? "gap-2" : "min-h-12 gap-3"\)\}/);
  assert.match(source, /className=\{cn\("flex min-w-0 flex-col justify-center text-right", compact \? "min-h-8 flex-none" : "min-h-10 flex-1"\)\}/);
  assert.doesNotMatch(source, /className=\{cn\("flex items-start", compact \?/);
  assert.match(source, /aria-label="بستن پیام"/);
  assert.match(source, /toast\.description \? <p/);
});
