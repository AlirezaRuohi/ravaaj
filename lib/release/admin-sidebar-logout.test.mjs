import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const shellPath = new URL("../../app/admin/_components/AdminShell.tsx", import.meta.url);

async function readAdminShell() {
  return readFile(shellPath, "utf8");
}

test("admin sidebar renders the logout action at the bottom on desktop and mobile", async () => {
  const source = await readAdminShell();

  assert.equal((source.match(/<AdminLogoutButton/g) ?? []).length, 2);
  assert.match(source, /<AdminLogoutButton compact=\{compact\} \/>/);
  assert.match(source, /<div className="mt-auto border-t border-white\/10 p-3">\s*<AdminLogoutButton \/>/);
});

test("admin logout button calls the dedicated admin logout endpoint and redirects", async () => {
  const source = await readAdminShell();
  const route = await readFile(new URL("../../app/api/admin/auth/logout/route.ts", import.meta.url), "utf8");

  assert.match(source, /fetch\("\/api\/admin\/auth\/logout", \{/);
  assert.match(source, /method: "POST"/);
  assert.match(source, /window\.location\.assign\(payload\?\.redirectTo \?\? "\/"\)/);
  assert.match(route, /redirectTo: adminLoginPath\(\)/);
  assert.match(source, /خروج از حساب/);
});


test("admin sidebar navigation stays visually quiet while remaining scrollable", async () => {
  const source = await readAdminShell();
  const css = await readFile(new URL("../../app/admin/admin.css", import.meta.url), "utf8");

  assert.match(source, /admin-sidebar-nav min-h-0 flex-1 overflow-y-auto/);
  assert.doesNotMatch(source, /bg-gradient-to-b from-violet-600 to-amber-400/);
  assert.match(source, /active \? "bg-violet-50\/70 text-violet-800"/);
  assert.match(css, /\.admin-sidebar-nav \{[\s\S]*scrollbar-width: none;[\s\S]*overscroll-behavior: contain;/);
  assert.match(css, /\.admin-sidebar-nav::\-webkit-scrollbar \{[\s\S]*display: none;/);
});


test("admin sidebar tooltips are immediate only for icon-only controls", async () => {
  const source = await readAdminShell();
  const tooltip = await readFile(new URL("../../components/GlobalTooltip.tsx", import.meta.url), "utf8");

  assert.doesNotMatch(source, /title=\{route\.title\}/);
  assert.doesNotMatch(source, /title="مرکز عملیات"/);
  assert.match(source, /data-tooltip=\{compact \? route\.title : undefined\}/);
  assert.match(source, /data-tooltip=\{compact \? "مرکز عملیات" : undefined\}/);
  assert.match(source, /data-tooltip-instant=\{compact \? "true" : undefined\}/);
  assert.match(source, /data-tooltip="فشرده کردن منو" data-tooltip-instant="true"/);
  assert.match(source, /data-tooltip="باز کردن منو" data-tooltip-instant="true"/);
  assert.match(source, /data-tooltip=\{compact \? label : undefined\}/);
  assert.match(tooltip, /const instant = host\.getAttribute\("data-tooltip-instant"\) === "true"/);
  assert.match(tooltip, /if \(instant\) \{\s*reveal\(\);\s*return;/);
  assert.match(tooltip, /tip\.instant \? "duration-75" : "duration-150"/);
});
