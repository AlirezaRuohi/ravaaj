import assert from "node:assert/strict";
import test from "node:test";
import { runAdminSessionSideEffects } from "./admin-session-side-effects";
import { deleteAdminCookieWhenWritable } from "./admin-cookie-guard";

test("admin session side effects cannot reject a valid login", async () => {
  const completed: string[] = [];
  const failures: Array<{ stage: string; error: unknown }> = [];
  const databaseError = Object.assign(new Error("admin_sessions schema drift"), { code: "P2022" });

  await assert.doesNotReject(() => runAdminSessionSideEffects(
    [
      {
        stage: "history_create",
        run: async () => {
          throw databaseError;
        },
      },
      {
        stage: "admin_last_seen",
        run: async () => {
          completed.push("last-seen");
        },
      },
    ],
    (stage, error) => failures.push({ stage, error }),
  ));

  assert.deepEqual(completed, ["last-seen"]);
  assert.deepEqual(failures, [{ stage: "history_create", error: databaseError }]);
});

test("synchronous side-effect failures are isolated too", async () => {
  const failures: string[] = [];

  await assert.doesNotReject(() => runAdminSessionSideEffects(
    [{
      stage: "history_touch",
      run: () => {
        throw new Error("sync failure");
      },
    }],
    (stage) => failures.push(stage),
  ));

  assert.deepEqual(failures, ["history_touch"]);
});

test("readonly Server Component cookies never turn expired admin sessions into a 500", () => {
  const readonlyStore = {
    delete: () => { throw new Error("Cookies can only be modified in a Server Action or Route Handler."); },
  };
  assert.equal(deleteAdminCookieWhenWritable(readonlyStore, "admin_session"), false);
  const cleared: string[] = [];
  assert.equal(deleteAdminCookieWhenWritable({ delete: (name) => { cleared.push(name); } }, "admin_session"), true);
  assert.deepEqual(cleared, ["admin_session"]);
  assert.throws(
    () => deleteAdminCookieWhenWritable({ delete: () => { throw new Error("unexpected failure"); } }, "admin_session"),
    /unexpected failure/,
  );
});
