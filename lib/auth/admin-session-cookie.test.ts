import assert from "node:assert/strict";
import test from "node:test";
import { clearInvalidAdminSessionCookie } from "./admin-session-cookie";

test("read-only server rendering can reject an expired admin cookie without throwing", () => {
  const expiredCookie = {
    delete: (_name: string) => {
      throw new Error("Cookies can only be modified in a Server Action or Route Handler. Read more: https://nextjs.org/docs/app/api-reference/functions/cookies");
    },
  };
  assert.equal(clearInvalidAdminSessionCookie(expiredCookie), false);
});

test("route handler still deletes expired admin cookie when writes are allowed", () => {
  const removed: string[] = [];
  assert.equal(clearInvalidAdminSessionCookie({ delete: (name) => { removed.push(name); } }), true);
  assert.deepEqual(removed, ["ravaj_admin_session"]);
});

test("unexpected errors are not misclassified as read-only cookie errors", () => {
  const failure = new Error("Unexpected cookie storage failure");
  assert.throws(() => clearInvalidAdminSessionCookie({ delete: () => { throw failure; } }), failure);
});
