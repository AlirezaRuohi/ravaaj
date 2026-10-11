import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("500 error support actions keep all mobile icons in one right-aligned column", () => {
  const source = read("app/error.tsx");
  const contact = source.slice(source.indexOf("function ContactItem("), source.indexOf("function PageAnimations("));
  assert.match(contact, /flex min-h-\[88px\] w-full flex-row items-center justify-start/);
  assert.match(contact, /text-right/);
  assert.match(contact, /h-\[50px\] w-\[50px\] shrink-0/);
  assert.match(contact, /min-w-0 flex-1/);
  assert.doesNotMatch(contact, /items-center justify-center gap-3/);
});

test("expired user sessions never mutate cookies during Server Component reads", () => {
  const source = read("lib/auth/session.ts");
  const resolver = source.slice(source.indexOf("async function resolveSessionUserId"), source.indexOf("// React cache is request-scoped"));
  assert.doesNotMatch(resolver, /store\.delete\(USER_SESSION_COOKIE\)/);
  assert.match(source, /export async function destroySession\(\)/);
  assert.match(source, /store\.delete\(USER_SESSION_COOKIE\)/);
});

test("dashboard routes expired credentials through a verifying handler, not a 500 page", () => {
  const layout = read("app/(dashboard)/layout.tsx");
  const route = read("app/auth/session-expired/route.ts");
  assert.match(layout, /cookies\(\)\)\.has\(USER_SESSION_COOKIE\)\) redirect\("\/auth\/session-expired"\)/);
  assert.match(route, /hadSession \? await getSessionUserId\(\) : null/);
  assert.match(route, /if \(userId\)/);
  assert.match(route, /response\.cookies\.delete\(USER_SESSION_COOKIE\)/);
  assert.match(route, /destination\.searchParams\.set\("session", "expired"\)/);
  assert.match(route, /"Cache-Control", "private, no-store/);
});

test("home shows a one-time accessible session expiration toast with relogin action", () => {
  const root = read("app/layout.tsx");
  const toast = read("components/auth/SessionExpiryToast.tsx");
  assert.match(root, /<SessionExpiryToast \/>/);
  assert.match(toast, /url\.searchParams\.get\("session"\) !== "expired"/);
  assert.match(toast, /url\.searchParams\.delete\("session"\)/);
  assert.match(toast, /role="status" aria-live="polite"/);
  assert.match(toast, /w-\[calc\(100vw-1\.5rem\)\] max-w-\[450px\]/);
  assert.match(toast, /href="\/auth\?next=%2Fme"/);
});
