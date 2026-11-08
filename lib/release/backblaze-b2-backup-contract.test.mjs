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

test("encrypted Backblaze worker parses as shell and fails closed without secrets", () => {
  if (process.platform === "win32") return;
  const syntax = spawnSync("bash", ["-n", scriptPath], { encoding: "utf8" });
  assert.equal(syntax.status, 0, syntax.stderr);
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
  assert.match(workflow, /github\.actor == 'AlirezaRuohi'/);
  assert.match(workflow, /refs\/heads\/master/);
  assert.doesNotMatch(workflow, /environment: production-backups/);
  assert.match(workflow, /BACKBLAZE_B2_APPLICATION_KEY: \$\{\{ secrets\.BACKBLAZE_B2_APPLICATION_KEY \}\}/);
  assert.doesNotMatch(workflow, /cloudflare|R2_ACCESS_KEY/i);
});

test("Ubuntu 24.04 backup setup does not install unavailable awscli APT package", () => {
  assert.equal(workflow.includes("sudo apt-get install -y ca-certificates curl age awscli"), false);
  assert.ok(workflow.includes("runs-on: ubuntu-24.04"));
  assert.ok(workflow.includes("command -v aws"));
  assert.ok(workflow.includes("awscli.amazonaws.com/awscli-exe-linux-x86_64.zip"));
  assert.ok(workflow.includes("aws --version"));
  assert.ok(workflow.includes("postgresql-client-17"));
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
  assert.match(script, /s3api put-object/);
  assert.match(script, /s3api head-object/);
  assert.match(script, /Metadata\."encrypted-sha256"/);
  assert.doesNotMatch(script, /pg_restore.*--dbname|DROP DATABASE/);
});
