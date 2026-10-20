import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const shell = readFileSync(new URL("../../components/dashboard/DashboardShell.tsx", import.meta.url), "utf8");
const group = shell.slice(shell.indexOf("function ClassicSidebarGroup({"), shell.indexOf("type UtilityTone", shell.indexOf("function ClassicSidebarGroup({")));

test("active dashboard sidebar groups can be collapsed manually", () => {
  assert.match(group, /const active = group\.items\.some\(\(item\) => isActive\(pathname, view, item\)\)/);
  assert.match(group, /const expanded = expansionOverride\?\.routeKey === routeKey \? expansionOverride\.expanded : active/);
  assert.match(group, /onClick=\{\(\) => setExpansionOverride\(\{ routeKey, expanded: !expanded \}\)\}/);
  assert.doesNotMatch(group, /const expanded = active \|\| open/);
});

test("sidebar collapse state resets on route or workspace change while active links remain highlighted", () => {
  assert.match(group, /const routeKey = `\$\{pathname\}:\$\{view\}:\$\{workspaceId\}`/);
  assert.match(group, /active\s*\? "border border-violet-200/);
  assert.match(group, /aria-expanded=\{expanded\}/);
  assert.match(group, /inert=\{!expanded\}/);
  assert.match(group, /aria-hidden=\{!expanded\}/);
  assert.match(group, /expanded \? "grid-rows-\[1fr\] opacity-100" : "grid-rows-\[0fr\] opacity-0"/);
});
