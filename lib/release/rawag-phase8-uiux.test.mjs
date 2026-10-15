import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("phase 8 enforces a single reusable branded portal dropdown across feedback and admin", () => {
  const shared = read("components/forms/RawagSelect.tsx");
  const usage = read("app/(dashboard)/me/revenue/plus-v2/PlusV2UsageClient.tsx");
  const admin = read("app/admin/_components/PaymentGatewaysAdminClient.tsx");
  assert.match(shared, /createPortal/);
  assert.match(shared, /ravaj-connection-scroll/);
  assert.match(shared, /aria-haspopup="listbox"/);
  assert.match(shared, /aria-expanded=\{open\}/);
  assert.match(shared, /aria-selected=\{active\}/);
  assert.match(shared, /Escape/);
  assert.match(shared, /ArrowDown/);
  assert.match(shared, /ArrowUp/);
  assert.match(shared, /focus\(\{ preventScroll: true \}\)/);
  assert.match(shared, /disabled=\{option.disabled\}/);
  assert.match(shared, /Math.min\(box.width, window.innerWidth - margin \* 2\)/);
  assert.match(usage, /<RawagSelect/);
  assert.match(admin, /<RawagSelect/);
  assert.doesNotMatch(usage, /<select(?:\s|>)/);
  assert.doesNotMatch(admin, /<select(?:\s|>)/);
});

test("phase 8 dropdowns preserve Rawag violet scrollbar and accessible keyboard close", () => {
  const global = read("app/globals.css");
  const adminCss = read("app/admin/admin.css");
  const location = read("components/forms/BeautifulLocationSelect.tsx");
  const publisher = read("components/identity/PublisherIdentitySelector.tsx");
  const auth = read("app/auth2/AuthFlowClient.tsx");
  assert.match(global, /\.ravaj-connection-scroll::-webkit-scrollbar-thumb/);
  assert.match(global, /scrollbar-color: rgba\(124, 58, 237/);
  assert.match(adminCss, /\.admin-surface \.ravaj-connection-scroll/);
  assert.match(adminCss, /linear-gradient\(180deg, rgba\(196, 181, 253/);
  assert.match(location, /ravaj-connection-scroll/);
  assert.match(location, /triggerRef\.current\?\.focus\(\)/);
  assert.match(publisher, /ravaj-connection-scroll/);
  assert.match(publisher, /handleOutside/);
  assert.match(publisher, /handleKeys/);
  assert.match(auth, /ravaj-connection-scroll/);
});

test("phase 8 preserves responsive payment and staff flows with safe-area, feedback and wrapping", () => {
  const user = read("app/(dashboard)/me/revenue/plus-v2/payment/PaymentMethodV71Client.tsx");
  const admin = read("app/admin/_components/ManualPaymentReviewClient.tsx");
  const methods = read("app/admin/_components/Phase71PaymentSettings.tsx");
  assert.match(user, /safe-area-inset-bottom/);
  assert.match(user, /overflow-x-clip/);
  assert.match(user, /break-all/);
  assert.match(user, /disabled:cursor-not-allowed/);
  assert.match(admin, /safe-area-inset-bottom/);
  assert.match(admin, /overflow-x-clip/);
  assert.match(admin, /focus-visible:outline-2/);
  assert.match(methods, /max-w-full/);
});

test("phase 8 browser test matrix remains gated and includes small mobile, tablet, desktop and keyboard", () => {
  const route = read("app/e2e-fixtures/dashboard-mobile/page.tsx");
  const spec = read("tests/mobile/rawag-phase8-uiux.spec.ts");
  assert.match(route, /DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED === "true"/);
  assert.match(route, /notFound\(\)/);
  assert.match(route, /<Phase8SelectFixture/);
  for (const width of [320, 375, 390, 768, 1440]) {
    assert.match(spec, new RegExp(`width: ${width}\\b`));
  }
  assert.match(spec, /page.keyboard.press\("Escape"\)/);
  assert.match(spec, /scrollWidth/);
  assert.match(spec, /reducedMotion: "reduce"/);
});
