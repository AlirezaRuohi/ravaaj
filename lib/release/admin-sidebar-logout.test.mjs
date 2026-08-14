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

  assert.match(source, /fetch\("\/api\/admin\/auth\/logout", \{/);
  assert.match(source, /method: "POST"/);
  assert.match(source, /window\.location\.assign\(payload\?\.redirectTo \?\? "\/admin\/login"\)/);
  assert.match(source, /خروج از حساب/);
});
