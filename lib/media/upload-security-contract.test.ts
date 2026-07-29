import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const clientRoute = readFileSync("app/api/upload/client/route.ts", "utf8");
const clientHelper = readFileSync("lib/media/client-upload.ts", "utf8");
const finalizeRoute = readFileSync("app/api/upload/finalize/route.ts", "utf8");
const processor = readFileSync("lib/media/prepare-media-upload.ts", "utf8");
const sweep = readFileSync("lib/media/incoming-sweep.ts", "utf8");
const sessionStore = readFileSync("lib/media/upload-session.ts", "utf8");
const hourlyWorkflow = readFileSync(
  ".github/workflows/media-incoming-sweep.yml",
  "utf8",
);

test("quota is reserved before a client upload token is returned", () => {
  const reservation = clientRoute.indexOf("createOrGetUploadSession");
  const tokenOptions = clientRoute.indexOf("maximumSizeInBytes: parsed.data.expectedBytes");
  assert.ok(reservation >= 0);
  assert.ok(tokenOptions > reservation);
  assert.match(clientRoute, /media-token-user/);
  assert.match(clientRoute, /media-token-ip/);
  assert.match(clientRoute, /media-token-device/);
});

test("incoming uploads are private and exact-size scoped", () => {
  assert.match(clientHelper, /access:\s*"private"/);
  assert.match(clientRoute, /maximumSizeInBytes:\s*parsed\.data\.expectedBytes/);
  assert.match(clientRoute, /addRandomSuffix:\s*false/);
  assert.match(finalizeRoute, /blobResult\.blob\.size === session\.expectedBytes/);
  assert.match(finalizeRoute, /actualType === session\.mimeType/);
});

test("unsafe media never falls back to the raw source", () => {
  assert.match(processor, /decoded_reencoded_sharp/);
  assert.match(processor, /ffprobe_validated_ffmpeg_transcoded/);
  assert.doesNotMatch(processor, /return\s+fallback/);
  assert.match(finalizeRoute, /prepareMediaUpload\(sourceFile/);
});

test("orphan cleanup deletes storage before releasing reservations", () => {
  const deletion = sweep.indexOf("await del(blob.pathname");
  const release = sweep.indexOf("await abortUploadSession(sessionId, { lifecycleLock }");
  assert.ok(deletion >= 0);
  assert.ok(release > deletion);
  assert.match(hourlyWorkflow, /cron:\s*"17 \* \* \* \*"/);
  assert.match(sweep, /retained quota because Blob deletion failed/);
  assert.match(hourlyWorkflow, /\/api\/cron\/incoming-media-sweep/);
});

test("upload callbacks cannot downgrade a completed or finalizing session", () => {
  assert.match(sessionStore, /session\.status == 'completed' or session\.status == 'aborted'/);
  assert.match(sessionStore, /session\.status ~= 'finalizing'/);
  assert.match(sessionStore, /cjson\.decode/);
  assert.match(sessionStore, /KEEPTTL/);
});
