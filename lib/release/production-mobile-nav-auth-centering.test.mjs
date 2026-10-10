import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("production mobile navigation is a solid, elevated panel and closes on navigation", () => {
  const header = read("components/layout/Header.tsx");
  assert.match(header, /contain: "layout"/);
  assert.doesNotMatch(header, /contain: "paint"/);
  assert.match(header, /id="ravaj-mobile-menu"[\s\S]*?border border-violet-200\/80 bg-white shadow-/);
  assert.match(header, /rounded-\[27px\] border border-violet-100 bg-white p-2/);
  assert.match(header, /href=\{item\.href\}\s+onClick=\{\(\) => setIsMenuOpen\(false\)\}/);
});

test("both standalone login pages center the card on mobile without cutting off small screens", () => {
  const page = read("app/auth/page.tsx");
  const auth = read("components/auth/AuthFlowClient.tsx");
  const auth2 = read("app/auth2/AuthFlowClient.tsx");
  assert.match(page, /display: flex;\s+align-items: center;\s+justify-content: center;/);
  assert.match(auth, /flex min-h-dvh items-center justify-center/);
  assert.match(auth, /grid-rows-\[minmax\(0,1fr\)\]/);
  assert.match(auth2, /flex h-dvh min-h-0 items-center justify-center/);
  assert.match(auth2, /grid-rows-\[minmax\(0,1fr\)\]/);
  assert.match(auth2, /order-1 flex min-h-0 w-full items-center justify-center/);
  assert.match(auth2, /min-h-0 max-h-\[calc\(100dvh-2rem\)\]/);
});
