import assert from "node:assert/strict";
import test from "node:test";
import { runAdminSessionSideEffects } from "./admin-session-side-effects";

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
