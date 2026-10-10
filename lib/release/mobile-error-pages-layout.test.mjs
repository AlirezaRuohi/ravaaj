import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("404 and 403 mobile support callouts keep icons right and buttons in their own row", () => {
  for (const file of ["app/not-found.tsx", "app/403/page.tsx"]) {
    const source = read(file);
    assert.match(source, /grid grid-cols-\[64px_minmax\(0,1fr\)\] items-center/);
    assert.match(source, /col-start-1 row-start-1 flex h-\[64px\] w-\[64px\] shrink-0/);
    assert.match(source, /col-start-2 row-start-1 min-w-0 text-right/);
    assert.match(source, /col-span-2 row-start-2 inline-flex h-\[58px\] w-full/);
  }
});

test("404 and 403 suggested cards grow rather than clip multiline descriptions", () => {
  const notFound = read("app/not-found.tsx");
  const forbidden = read("app/403/page.tsx");
  assert.match(notFound, /group relative flex min-h-\[390px\] w-full/);
  assert.match(notFound, /sm:min-h-\[420px\]/);
  assert.match(forbidden, /group relative flex min-h-\[320px\] w-full/);
  for (const source of [notFound, forbidden]) {
    assert.match(source, /shrink-0 transition duration-300 group-hover:-translate-x-1/);
    assert.doesNotMatch(source, /group relative flex h-\[(?:390|320)px\] w-full/);
  }
});

test("gateway error page already centers its content without altering its layout", () => {
  const source = read("app/(checkout)/payment/gateway/error.tsx");
  assert.match(source, /grid min-h-dvh place-items-center/);
  assert.match(source, /w-full max-w-md/);
});
