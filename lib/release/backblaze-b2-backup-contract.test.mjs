import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const root = process.cwd();
const scriptPath = resolve(root, "scripts/backup/backblaze-b2-backup.sh");
const workflowPath = resolve(root, ".github/workflows/backblaze-b2-backup.yml");
const script = readFileSync(scriptPath, "utf8");
const workflow = readFileSync(workflowPath, "utf8");

test("encrypted Backblaze worker parses as Bash and fails closed without secrets", () => {
  if (process.platform === "win32") return;
  const syntax = spawnSync("bash", ["-n", scriptPath], { encoding: "utf8" });

  // The managed production builder uses node:alpine, which intentionally has no Bash.
  // Keep the script's interpreter and fail-closed contract checked there; full syntax
  // and execution checks still run on Bash-enabled CI and developer environments.
  if (syntax.error?.code === "ENOENT") {
    assert.match(script, /^#!\/usr\/bin\/env bash$/m);
    assert.match(script, /missing required configuration:/);
    return;
  }

  assert.equal(syntax.status, 0, syntax.stderr ?? syntax.error?.message ?? "bash -n failed");
  const run = spawnSync("bash", [scriptPath], {
    cwd: root,
    env: { PATH: process.env.PATH ?? "/usr/bin:/bin" },
    encoding: "utf8",
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /missing required configuration/);
});

test("backup workflow has explicit opt-in, master restriction and owner dispatch", () => {
  // Commit hash matches the immutable upstream actions/checkout v4.2.2 tag.
  assert.match(workflow, /uses: actions\/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4\.2\.2/);
  assert.match(workflow, /BACKUP_B2_ENABLED == 'true'/);
  assert.match(workflow, /BACKUP_B2_SCHEDULE_ENABLED == 'true'/);
  assert.ok(workflow.includes('BACKUP_FULL_REMOTE_VERIFY:'));
  assert.match(workflow, /github\.actor == 'AlirezaRuohi'/);
  assert.match(workflow, /refs\/heads\/master/);
  assert.doesNotMatch(workflow, /environment: production-backups/);
  assert.match(workflow, /BACKBLAZE_B2_APPLICATION_KEY: \$\{\{ secrets\.BACKBLAZE_B2_APPLICATION_KEY \}\}/);
  assert.doesNotMatch(workflow, /cloudflare|R2_ACCESS_KEY/i);
});

test("Ubuntu 24.04 bootstrap installs native B2 rclone client", () => {
  assert.ok(workflow.includes("runs-on: ubuntu-24.04"));
  assert.ok(workflow.includes("sudo apt-get install -y ca-certificates curl age rclone"));
  assert.ok(workflow.includes("rclone version"));
  assert.ok(workflow.includes("postgresql-client-17"));
  assert.equal(workflow.includes("awscli-exe-linux-x86_64.zip"), false);
});

test("worker only reads approved public schema, encrypts before B2 upload and checks remote object", () => {
  assert.match(script, /gwsamcgoxpszwkfhfbzk/);
  assert.ok(script.includes('pg17_bin="/usr/lib/postgresql/17/bin"'));
  assert.ok(script.includes('pg17_dump="$pg17_bin/pg_dump"'));
  assert.ok(script.includes('pg17_restore="$pg17_bin/pg_restore"'));
  assert.ok(script.includes('"$pg17_dump" --version'));
  assert.ok(script.includes('"$pg17_restore" --version'));
  assert.ok(script.includes('"$pg17_dump" --format=custom --no-owner --no-acl --schema=public'));
  assert.ok(script.includes('"$pg17_restore" --list'));
  assert.equal(script.includes("for tool in pg_dump pg_restore"), false);
  assert.match(script, /age -r "\$BACKUP_AGE_RECIPIENT"/);
  assert.ok(script.includes('RCLONE_CONFIG_RAVAAJB2_TYPE="b2"'));
  assert.ok(script.includes('RCLONE_CONFIG_RAVAAJB2_ACCOUNT="$BACKBLAZE_B2_KEY_ID"'));
  assert.ok(script.includes('RCLONE_CONFIG_RAVAAJB2_KEY="$BACKBLAZE_B2_APPLICATION_KEY"'));
  assert.ok(script.includes('rclone --config /dev/null copyto'));
  assert.ok(script.includes('rclone --config /dev/null check'));
  assert.ok(script.includes('rclone --config /dev/null cat'));
  assert.ok(script.indexOf('age -r "$BACKUP_AGE_RECIPIENT"') < script.indexOf("rclone --config /dev/null copyto"));
  assert.equal(script.includes('aws --endpoint-url'), false);
  assert.equal(script.includes("BACKBLAZE_B2_ENDPOINT"), false);
  assert.doesNotMatch(script, /pg_restore.*--dbname|DROP DATABASE/);
});
