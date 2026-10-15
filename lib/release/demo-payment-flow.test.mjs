import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const migration = read("../../prisma/migrations/20260724143000_make_gateway_registry_provider_neutral/migration.sql");
const paymentPage = read("../../app/(checkout)/payment/page.tsx");
const gatewayPage = read("../../app/(checkout)/payment/gateway/GatewayClient.tsx");
const gatewayRoute = read("../../app/(checkout)/payment/gateway/page.tsx");
const gatewayLoading = read("../../app/(checkout)/payment/gateway/loading.tsx");
const gatewayRegistry = read("../payments/gateways.ts");
const gatewayAdmin = read("../../app/admin/_components/PaymentGatewaysAdminClient.tsx");
const readiness = read("../../app/api/health/ready/route.ts");

test("payment uses one provider-neutral gateway registry", () => {
  assert.match(migration, /درگاه پرداخت رواج/);
  assert.match(migration, /پرداخت امن از طریق درگاه انتخاب‌شده/);
  assert.match(migration, /"provider" = 'demo'|"key" = 'ravaj-demo'/);
  assert.match(gatewayRegistry, /PAYMENT_GATEWAY_PROVIDER_DEFINITIONS/);
  assert.match(gatewayRegistry, /zarinpal/);
  assert.match(gatewayRegistry, /idpay/);
  assert.match(gatewayRegistry, /nextpay/);
  assert.match(gatewayRegistry, /IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS/);
  assert.match(gatewayRegistry, /publicGatewayBrand/);
});

test("payment landing starts from a payable target instead of a special test gateway", () => {
  assert.match(paymentPage, /پرداخت امن رواج/);
  assert.match(paymentPage, /تمام درگاه‌های فعال سامانه نمایش داده می‌شوند/);
  assert.match(paymentPage, /\/me\?view=wallet/);
  assert.match(paymentPage, /\/hamrahi/);
  assert.match(paymentPage, /\/me\/revenue/);
  assert.match(paymentPage, /برای نیازها وجهی جابه‌جا نمی‌شود/);
  assert.doesNotMatch(paymentPage, /href: "\/needs"/);
  assert.doesNotMatch(paymentPage, /QuickTestPaymentButton/);
  assert.doesNotMatch(paymentPage, /پرداخت آزمایشی رواج/);
});


test("gateway route renders meaningful HTML before client hydration", () => {
  assert.match(gatewayRoute, /searchParams: Promise/);
  assert.match(gatewayRoute, /initialParams/);
  assert.match(gatewayRoute, /force-dynamic/);
  assert.doesNotMatch(gatewayRoute, /fallback=\{null\}/);
  assert.doesNotMatch(gatewayPage, /useSearchParams/);
  assert.match(gatewayLoading, /در حال آماده‌سازی پرداخت/);
});

test("checkout lets the user select any active registered gateway", () => {
  assert.match(gatewayPage, /fetch\(`\/api\/payment-gateways\$\{gatewayQuery\}`/);
  assert.match(gatewayPage, /gateways\.map\(\(gateway\)/);
  assert.match(gatewayPage, /name="gateway"/);
  assert.match(gatewayPage, /gatewayKey: selectedGateway/);
  assert.match(gatewayPage, /ادامه و پرداخت/);
  assert.doesNotMatch(gatewayPage, /gateway\.mode === "sandbox"/);
  assert.doesNotMatch(gatewayPage, /درگاه آزمایشی/);
});

test("admin can register future bank providers without redesigning checkout", () => {
  assert.match(gatewayAdmin, /value: "zarinpal"/);
  assert.match(gatewayAdmin, /value: "idpay"/);
  assert.match(gatewayAdmin, /value: "nextpay"/);
  assert.match(gatewayAdmin, /value: "custom"/);
  assert.match(gatewayAdmin, /<RawagSelect/);
  assert.doesNotMatch(gatewayAdmin, /<select(?:\\s|>)/);
  assert.match(gatewayAdmin, /بدون تغییر صفحه پرداخت/);
  assert.match(readiness, /IMPLEMENTED_PAYMENT_GATEWAY_PROVIDERS/);
  assert.match(readiness, /هیچ درگاه پرداخت فعال و قابل استفاده‌ای/);
});


test("gateway checkout stays compact and production-ready on desktop", () => {
  assert.match(gatewayPage, /src="\/icons\/ravaj\.svg"/);
  assert.match(gatewayPage, /lg:grid-cols-\[minmax\(0,1\.15fr\)_minmax\(300px,\.85fr\)\]/);
  assert.match(gatewayPage, /lg:max-h-\[calc\(100dvh-2rem\)\]/);
  assert.match(gatewayPage, /walletHasBalance/);
  assert.match(gatewayPage, /showWalletSection/);
  assert.match(gatewayPage, /نام ثبت‌شده در حساب کاربری نمایش داده می‌شود/);
  assert.match(gatewayPage, /نامی که خودتان وارد می‌کنید نمایش داده می‌شود/);
  assert.match(gatewayPage, /data-testid="gateway-list"/);
  assert.match(gatewayPage, /data-testid="payment-amount"/);
  assert.doesNotMatch(gatewayPage, /درگاه‌های این صفحه از تنظیمات فعال سامانه خوانده می‌شوند/);
});
