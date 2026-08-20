import assert from "node:assert/strict";
import test from "node:test";
import { resolveAdminLoginPath } from "./admin-entry-path";

test("admin entry path accepts a private multi-segment path", () => {
  assert.equal(
    resolveAdminLoginPath("/team-operations/access-8f42d9/"),
    "/team-operations/access-8f42d9",
  );
});

test("admin entry path rejects reserved, shallow and malformed paths", () => {
  for (const candidate of [
    "/admin/login",
    "/api/private-access",
    "/system/admin-entry",
    "/single-segment",
    "/Team/Private-Access",
    "/team/private_access",
    "team/private-access",
  ]) {
    assert.equal(resolveAdminLoginPath(candidate), "/control-room/access");
  }
});

