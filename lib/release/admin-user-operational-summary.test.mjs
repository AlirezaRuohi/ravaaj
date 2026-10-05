import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("admin user operational summary renders full Persian dates and copyable IDs", async () => {
  const detail = await read("app/admin/_components/UserDetailClient.tsx");

  assert.match(detail, /new Intl\.DateTimeFormat\("fa-IR-u-ca-persian"/);
  assert.match(detail, /timeZone: "Asia\/Tehran"/);
  assert.match(detail, /weekday: "long"/);
  assert.match(detail, /second: "2-digit"/);
  assert.match(detail, /formatAdminPersianDateTime\(record\.joinedAt \?\? record\.createdAt\)/);
  assert.match(detail, /formatAdminPersianDateTime\(record\.lastLoginAt \?\? record\.updatedAt\)/);
  assert.match(detail, /navigator\.clipboard\?\.writeText/);
  assert.match(detail, /شناسه کامل کاربر کپی شد/);
  assert.match(detail, /برای کپی شناسه کامل کلیک کنید/);
  assert.match(detail, /compactIdentifier\(record\.id\)/);
});
