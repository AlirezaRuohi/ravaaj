import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const require = createRequire(import.meta.url);
const nextServer = require("next/server");
const oldPassword = "Old-Test-Password42";
const newPassword = "New-Test-Password42";

function load(path, dependencies = {}) {
  const source = readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  const runtimeModule = { exports: {} };
  new Function("require", "module", "exports", outputText)((name) => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, runtimeModule, runtimeModule.exports);
  return runtimeModule.exports;
}

const policy = load("lib/auth/password-policy.ts");
const boundedJson = load("lib/http/bounded-json.ts");
const originPolicy = load("lib/http/same-origin.ts");
const bcrypt = {
  hash: async (password) => `hash:${password}`,
  compare: async (password, hash) => hash === `hash:${password}`,
};

function userPasswordFixture({ temporary = false, expiresAt = null, updatedCount = 1 } = {}) {
  const calls = [];
  const tx = {
    userPasswordCredential: {
      findUnique: async () => ({
        passwordHash: `hash:${oldPassword}`, mustChangePassword: temporary, temporaryExpiresAt: expiresAt,
      }),
      updateMany: async (input) => { calls.push(["update", input]); return { count: updatedCount }; },
    },
    passwordHistory: {
      findMany: async () => [],
      create: async () => { calls.push(["history"]); },
    },
  };
  const session = {
    getSessionUserId: async () => "test-user",
    revokeUserSessions: async () => { calls.push(["revoke"]); },
    destroySession: async () => { calls.push(["logout"]); },
  };
  const service = load("lib/auth/user-password.ts", {
    bcryptjs: bcrypt,
    "@/lib/db/prisma": { prisma: { $transaction: async (run) => run(tx) } },
    "@/lib/auth/provisional-access": {},
    "@/lib/auth/identity": {},
    "@/lib/auth/users": {},
    "@/lib/auth/session": session,
    "@/lib/auth/password-policy": policy,
    "@/lib/auth/user-password-compat": {},
  });
  const route = load("app/api/auth/password-change/route.ts", {
    "next/server": nextServer,
    "@/lib/http/bounded-json": boundedJson,
    "@/lib/http/same-origin": originPolicy,
    "@/lib/auth/session": session,
    "@/lib/auth/user-password": service,
    "@/lib/security/rate-limit": {
      consumeRateLimit: async () => ({ allowed: true }),
      getClientIp: () => "local-test",
    },
    "@/lib/notifications/events": { emitNotificationEvent: async () => { calls.push(["notify"]); } },
  });
  return { post: route.POST, calls };
}

function passwordRequest(fetchSite = "same-origin") {
  return new Request("https://example.test/api/auth/password-change", {
    method: "POST",
    headers: { "content-type": "application/json", "sec-fetch-site": fetchSite },
    body: JSON.stringify({ password: newPassword, confirmPassword: newPassword }),
  });
}

test("temporary password rotation rejects ordinary and expired credentials", async () => {
  for (const options of [{}, { temporary: true, expiresAt: new Date(0) }]) {
    const { post, calls } = userPasswordFixture(options);
    assert.equal((await post(passwordRequest())).status, 403);
    assert.deepEqual(calls, []);
  }
});

test("temporary rotation commits once and revokes sessions after the credential write", async () => {
  const { post, calls } = userPasswordFixture({ temporary: true, expiresAt: new Date(Date.now() + 60_000) });
  assert.equal((await post(passwordRequest("cross-site"))).status, 403);
  assert.deepEqual(calls, []);
  assert.equal((await post(passwordRequest())).status, 200);
  assert.deepEqual(calls.map(([kind]) => kind), ["update", "history", "revoke", "notify", "logout"]);
  const [, update] = calls[0];
  assert.equal(update.where.mustChangePassword, true);
  assert.equal(update.where.passwordHash, `hash:${oldPassword}`);
  assert.equal(update.data.mustChangePassword, false);
  assert.equal(update.data.temporaryExpiresAt, null);
});

test("a stale rotation leaves password history and sessions alone", async () => {
  const { post, calls } = userPasswordFixture({ temporary: true, updatedCount: 0 });
  assert.equal((await post(passwordRequest())).status, 409);
  assert.deepEqual(calls.map(([kind]) => kind), ["update"]);
});

test("admin password changes require the current password for an established account", async () => {
  const updates = [];
  const revoked = [];
  let mustChangePassword = false;
  const service = load("lib/auth/admin-password-recovery.ts", {
    "node:crypto": require("node:crypto"),
    bcryptjs: bcrypt,
    "@/lib/db/prisma": { prisma: { adminUser: { update: async (args) => { updates.push(args); } } } },
    "@/lib/redis": {},
    "@/lib/security/runtime-secrets": {},
    "@/lib/auth/password-policy": policy,
    "@/lib/auth/admin-auth": {
      findAdminForAuth: async () => ({ passwordHash: `hash:${oldPassword}`, status: "active", mustChangePassword }),
      revokeAllAdminSessions: async (...args) => { revoked.push(args); },
    },
    "@/lib/auth/admin-schema": { readAdminSchemaCapabilities: async () => ({ firstLoginColumn: true }) },
  });
  const change = (password) => service.changeCurrentAdminPassword("test-admin", newPassword, password);
  assert.equal((await change("")).ok, false);
  assert.equal((await change("incorrect")).ok, false);
  assert.deepEqual(updates, []);
  assert.deepEqual(revoked, []);
  assert.equal((await change(oldPassword)).ok, true);
  assert.equal(updates[0].where.mustChangePassword, false);

  mustChangePassword = true;
  assert.equal((await change("")).ok, true);
  assert.equal(updates[1].where.mustChangePassword, true);
  assert.equal(updates[1].data.mustChangePassword, false);
  assert.deepEqual(revoked, [["test-admin", "password_changed"], ["test-admin", "password_changed"]]);
});
