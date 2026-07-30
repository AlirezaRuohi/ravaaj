import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../../${path}`, import.meta.url), "utf8");

test("gateway primary action exposes the correct pointer cursor", async () => {
  const source = await read("app/(checkout)/payment/gateway/GatewayClient.tsx");
  assert.match(source, /className="[^"]*cursor-pointer[^"]*disabled:cursor-not-allowed[^"]*"/);
  assert.match(source, /ادامه و پرداخت/);
});

test("payment success keeps only useful receipt details and actions", async () => {
  const source = await read("components/payment/PaymentSuccess.tsx");

  assert.match(source, /مشخصات پرداخت/);
  assert.doesNotMatch(source, /علامت ثبت موفق پرداخت/);
  assert.doesNotMatch(source, /نتیجه پرداخت از درگاه انتخاب‌شده/);
  assert.doesNotMatch(source, /مشاهده همراهی‌ها/);

  const printIndex = source.indexOf("چاپ رسید");
  const backIndex = source.indexOf('{backLabel || "بازگشت و مشاهده"}');
  const receiptsIndex = source.indexOf("پرداخت‌ها و رسیدهای من");
  assert.ok(printIndex >= 0 && backIndex > printIndex && receiptsIndex > backIndex);
  assert.match(source, /onClick=\{\(\) => window\.print\(\)\}/);
  assert.match(source, /href=\{ticketHref\}[\s\S]*ثبت تیکت پشتیبانی/);
});

test("campaign receipt opens the supporters tab on the campaign detail page", async () => {
  const [successPage, campaignPage] = await Promise.all([
    read("app/(checkout)/payment/success/page.tsx"),
    Promise.all([
      read("app/hamrahi/[slug]/page.tsx"),
      read("app/hamrahi/[slug]/HamrahiDetailClient.tsx"),
    ]).then((parts) => parts.join("\n")),
  ]);

  assert.match(successPage, /tab=supporters#tab-panel/);
  assert.match(campaignPage, /const requestedTab = search\.get\("tab"\)/);
  assert.match(campaignPage, /setActiveTab\(requestedTab\)/);
  assert.match(campaignPage, /document\.getElementById\("tab-panel"\)\?\.scrollIntoView/);
});
