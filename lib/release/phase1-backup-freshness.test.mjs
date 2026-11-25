import assert from "node:assert/strict";
import test from "node:test";
import { checkBackblazeFreshness, evaluateBackupFreshness } from "../../scripts/backup/check-backblaze-b2-freshness.mjs";

const now = Date.parse("2026-11-22T20:00:00Z");
const file = (stamp, Size = 2048) => ({ Path: `${stamp}-run-1.tar.age`, Size, IsDir: false });
const env = {
  BACKBLAZE_B2_READ_KEY_ID: "readonly-test-key-id",
  BACKBLAZE_B2_READ_APPLICATION_KEY: "readonly-test-secret",
  BACKBLAZE_B2_BUCKET: "backup-test",
};

test("selects the newest valid encrypted backup, ignoring stale, tiny, future and invalid objects", () => {
  const records = [
    file("20261119T200000Z"),
    file("20261122T170000Z"),
    file("20261122T190000Z", 1024),
    file("20261123T200000Z"),
    file("20260931T200000Z"),
    { Path: "manifest.txt", Size: 2000, IsDir: false },
  ];
  assert.deepEqual(evaluateBackupFreshness(records, { now }), { ok: true, lastObjectAt: "2026-11-22T17:00:00.000Z" });
});

test("missing, stale and malformed listings fail", () => {
  assert.equal(evaluateBackupFreshness([], { now }).reason, "no-backup");
  assert.equal(evaluateBackupFreshness([file("20261120T200000Z")], { now }).reason, "stale-backup");
  assert.equal(evaluateBackupFreshness({}, { now }).reason, "invalid-inventory-or-threshold");
});

test("Backblaze inspection only lists metadata with explicit read credentials", async () => {
  const result = await checkBackblazeFreshness({
    env, now,
    run: async (name, args, options) => {
      assert.equal(name, "rclone");
      assert.deepEqual(args.slice(0, 4), ["--config", "/dev/null", "lsjson", "ravaajverify:backup-test/production/public"]);
      assert.ok(!args.includes(env.BACKBLAZE_B2_READ_APPLICATION_KEY));
      assert.equal(options.env.RCLONE_CONFIG_RAVAAJVERIFY_KEY, env.BACKBLAZE_B2_READ_APPLICATION_KEY);
      return { stdout: JSON.stringify([file("20261122T170000Z")]) };
    },
  });
  assert.equal(result.ok, true);
});

test("missing read credentials and listing errors fail closed without logging the error", async () => {
  const missing = await checkBackblazeFreshness({
    env: {}, run: async () => assert.fail("unexpected command"),
  });
  assert.equal(missing.reason, "missing-or-invalid-read-configuration");
  const unavailable = await checkBackblazeFreshness({
    env, run: async () => { throw new Error(env.BACKBLAZE_B2_READ_APPLICATION_KEY); },
  });
  assert.deepEqual(unavailable, { ok: false, reason: "inventory-unavailable" });
});
