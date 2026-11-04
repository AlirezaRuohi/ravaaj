import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const offlinePage = read("app/offline/page.tsx");
const serviceWorker = read("app/sw.js/route.ts");
const registrar = read("components/PwaRegistrar.tsx");
const authFlow = read("app/auth2/AuthFlowClient.tsx");
const authModal = read("components/auth/AuthModal.tsx");
const completeProfile = read("components/auth/CompleteProfileForm.tsx");

test("offline fallback verifies real Rawag reachability instead of trusting navigator.onLine", () => {
  assert.match(offlinePage, /\/api\/health/);
  assert.match(offlinePage, /cache:\s*"no-store"/);
  assert.match(offlinePage, /payload\.ok !== true/);
  assert.match(offlinePage, /navigator\.onLine === false/);
  assert.doesNotMatch(offlinePage, /if \(navigator\.onLine\)\s*returnToRequestedPage/);
});

test("offline page owns the complete viewport and cannot scroll", () => {
  assert.match(offlinePage, /position:\s*"fixed"/);
  assert.match(offlinePage, /inset:\s*0/);
  assert.match(offlinePage, /height:\s*"100dvh"/);
  assert.match(offlinePage, /overflow:\s*"hidden"/);
  assert.match(offlinePage, /overscrollBehavior:\s*"none"/);
  assert.match(offlinePage, /body\.style\.overflow = "hidden"/);
});

test("service worker only falls back after a genuine navigation network failure", () => {
  assert.match(serviceWorker, /const VERSION = "rawag-public-v8"/);
  assert.match(serviceWorker, /navigationPreload\.enable/);
  assert.match(serviceWorker, /request\.signal\?\.aborted/);
  assert.match(serviceWorker, /error instanceof TypeError/);
  assert.match(serviceWorker, /if \(aborted \|\| \(!timedOut && !networkFailure\)\) return Response\.error\(\)/);
  assert.match(serviceWorker, /request\.mode === "navigate" && acceptsHtml && !url\.pathname\.startsWith/);
});

test("service worker registration actively checks for the new worker", () => {
  assert.match(registrar, /updateViaCache:\s*"none"/);
  assert.match(registrar, /await registration\.update\(\)/);
  assert.match(registrar, /window\.isSecureContext/);
});

test("all registration surfaces use the existing Rawag SVG brand", () => {
  for (const source of [authFlow, authModal, completeProfile]) {
    assert.match(source, /\/icons\/ravaj\.svg/);
    assert.match(source, /next\/image/);
  }
});

test("OTP entry auto-verifies only once and preserves a failed code for correction", () => {
  assert.match(authFlow, /autoVerifyAvailableRef/);
  assert.match(authFlow, /void verify\(completeCode, true\)/);
  assert.doesNotMatch(authFlow, /if \(automatic\) \{\s*setCode\(Array\(OTP_LENGTH\)\.fill\(""\)\)/);

  assert.match(authModal, /autoVerifyAvailableRef/);
  assert.match(authModal, /void verifyOtp\(completeCode, true\)/);
  assert.match(authModal, /autoVerifyAvailableRef\.current = false/);
  assert.doesNotMatch(authModal, /if \(automatic\) \{\s*setOtp\(Array\(OTP_LENGTH\)\.fill\(""\)\)/);
});

test("offline page recovers immediately on online events and keeps polling reachability", () => {
  assert.match(offlinePage, /const AUTO_CHECK_MS = 5000/);
  assert.match(offlinePage, /window\.addEventListener\("online", \(\) => \{\s*void checkConnection\(\{ manual: true \}\)/);
  assert.match(offlinePage, /window\.addEventListener\("focus",/);
  assert.match(offlinePage, /window\.addEventListener\("pageshow",/);
  assert.match(offlinePage, /window\.setInterval\(\(\) =>/);
});
