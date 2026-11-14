import assert from "node:assert/strict";
import test from "node:test";
import { unusedImagePlatformFiles } from "./native-image-platform";

test("only Vercel Linux x64 glibc excludes its unused musl image libraries", () => {
  const expected = unusedImagePlatformFiles({ vercel: true, platform: "linux", arch: "x64", glibc: "2.34" });
  assert.equal(expected.length, 2);
  assert.ok(expected.every((file) => file.includes("linuxmusl-x64")));
  for (const runtime of [
    { vercel: false, platform: "linux", arch: "x64", glibc: "2.34" },
    { vercel: true, platform: "linux", arch: "x64" },
    { vercel: true, platform: "linux", arch: "arm64", glibc: "2.34" },
    { vercel: true, platform: "darwin", arch: "x64" },
    { vercel: true, platform: "win32", arch: "x64" },
  ]) assert.deepEqual(unusedImagePlatformFiles(runtime), []);
});
