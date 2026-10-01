import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFile(path.join(root, file), "utf8");

test("product creator card keeps typography and actions compact", async () => {
  const page = await read("components/products/RavajProductDetailPage.tsx");

  assert.match(page, /<IdentityAvatar[\s\S]*?className="relative h-16 w-16"[\s\S]*?avatarClassName="rounded-\[1\.2rem\] text-xl/);
  assert.match(page, /break-words text-lg font-black leading-7[^\n]*sm:text-xl/);
  assert.match(page, /line-clamp-3[^\n]*text-\[13px\][^\n]*sm:text-sm/);
  assert.match(page, /group\/creatorBtn relative mt-3 inline-flex h-12[^\n]*sm:h-\[3\.125rem\] sm:text-sm/);
  assert.match(page, /grid h-8 w-8 place-items-center rounded-xl/);

  assert.doesNotMatch(page, /className="relative h-\[4\.75rem\] w-\[4\.75rem\]/);
  assert.doesNotMatch(page, /break-words text-xl font-black leading-8[^\n]*sm:text-2xl/);
  assert.doesNotMatch(page, /group\/creatorBtn relative mt-4 inline-flex h-\[3\.25rem\][^\n]*sm:h-14 sm:text-base/);
});
