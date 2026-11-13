import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { readLocalPrivateMedia } from "./private-local-read";

const originalCwd = process.cwd();
const env = process.env as Record<string, string | undefined>;
const originalNodeEnv = env.NODE_ENV;
const originalVercel = env.VERCEL;
let fixtureRoot: string;

before(async () => {
  fixtureRoot = await mkdtemp(path.join(tmpdir(), "rawag-private-media-"));
  await mkdir(path.join(fixtureRoot, ".data", "media-private", "2026"), { recursive: true });
  await writeFile(path.join(fixtureRoot, ".data", "media-private", "2026", "proof.pdf"), "private-proof");
  await writeFile(path.join(fixtureRoot, ".data", "outside.pdf"), "outside-private-root");
  process.chdir(fixtureRoot);
  env.NODE_ENV = "development";
  delete env.VERCEL;
});

after(async () => {
  process.chdir(originalCwd);
  if (originalNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = originalNodeEnv;
  if (originalVercel === undefined) delete env.VERCEL;
  else env.VERCEL = originalVercel;
  await rm(fixtureRoot, { recursive: true, force: true });
});

test("development can read an existing private upload", async () => {
  assert.equal((await readLocalPrivateMedia("2026/proof.pdf"))?.toString(), "private-proof");
  assert.equal((await readLocalPrivateMedia("2026\\proof.pdf"))?.toString(), "private-proof");
});

test("missing uploads and paths escaping the private root are denied", async () => {
  for (const pathname of ["", "/", "missing.pdf", "../outside.pdf", "2026/../../outside.pdf", "..\\outside.pdf"]) {
    assert.equal(await readLocalPrivateMedia(pathname), null, pathname);
  }
});

test("production denies local uploads even when the requested file exists", async (t) => {
  env.NODE_ENV = "production";
  t.after(() => { env.NODE_ENV = "development"; });
  assert.equal(await readLocalPrivateMedia("2026/proof.pdf"), null);
});

test("Vercel Preview also denies local uploads", async (t) => {
  env.VERCEL = "1";
  t.after(() => { delete env.VERCEL; });
  assert.equal(await readLocalPrivateMedia("2026/proof.pdf"), null);
});
