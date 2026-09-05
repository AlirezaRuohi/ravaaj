import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8").replace(/\r\n/g, "\n");

test("admin session history is scoped to the current admin and exposes active state", () => {
  const route = read("app/api/admin/auth/sessions/route.ts");
  const client = read("app/admin/_components/AdminAccountClient.tsx");

  assert.match(route, /getAdminSession\(\{ allowPasswordChange: true \}\)/);
  assert.match(route, /listAdminSessions\(admin\.adminId\)/);
  assert.match(route, /revokeAdminSession\(sessionId, admin\.adminId\)/);
  assert.match(route, /session\.id === currentSessionId/);
  assert.match(route, /!session\.revokedAt && session\.expiresAt\.getTime\(\) > now/);
  assert.match(client, /نشست‌های فعال/);
  assert.match(client, /نشست‌های غیرفعال/);
  assert.match(client, /method: "DELETE"/);
  assert.match(client, /session\.current/);
});

test("admin login tolerates rolling admin schema migrations", () => {
  const auth = read("lib/auth/admin-auth.ts");
  const lastSeenStart = auth.indexOf('stage: "admin_last_seen"');
  const lastSeenEnd = auth.indexOf("},\n    ],", lastSeenStart);
  const lastSeenWrite = auth.slice(lastSeenStart, lastSeenEnd);

  assert.ok(lastSeenStart >= 0 && lastSeenEnd > lastSeenStart);
  assert.match(lastSeenWrite, /select:\s*\{\s*id:\s*true\s*\}/);
  assert.match(auth, /runAdminSessionSideEffects/);
});
