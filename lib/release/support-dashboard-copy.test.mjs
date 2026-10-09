import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const filePath = path.join(process.cwd(), "app/(dashboard)/me/MeDashboardClient.tsx");
const readDashboard = () => fs.readFile(filePath, "utf8");

test("support FAQ has practical ticket help and accurate payment-state guidance", async () => {
  const source = await readDashboard();
  const start = source.indexOf("function supportFaqItems(paymentGatewayState:");
  const end = source.indexOf("type StyledSelectOption =", start);
  assert.ok(start >= 0 && end > start);
  const faqSource = source.slice(start, end);
  assert.equal((faqSource.match(/\{ q: "/g) ?? []).length, 12);
  assert.ok(!faqSource.includes("چطور وارد حسابم شوم؟"), "the signed-in support page must not explain signing in");
  assert.ok(faqSource.includes("اگر بعد از ثبت تیکت اطلاعات تازه‌ای داشتم، چه کار کنم؟"), "support should explain how to add follow-up details");
  for (const topic of [
    "چطور تیکت پشتیبانی ثبت کنم؟",
    "پاسخ پشتیبانی را کجا ببینم؟",
    "برای بررسی مشکلم چه اطلاعاتی بنویسم؟",
    "می‌توانم به تیکت بسته‌شده دوباره پیام بدهم؟",
    "پرداخت‌های رواج واقعی‌اند؟",
    "اگر درباره پرداخت یا پاداش مشکلی داشتم چه کنم؟",
  ]) {
    assert.ok(faqSource.includes(topic), `Missing support question: ${topic}`);
  }
  assert.match(faqSource, /a: supportPaymentFaqAnswer\(paymentGatewayState\)/);
  assert.match(source, /if \(state === "live"\)/);
  assert.match(source, /if \(state === "sandbox"\)/);
  assert.match(source, /if \(state === "unavailable"\)/);
  assert.ok(!source.includes("میانگین پاسخ‌گویی: ۲ ساعت"));
});

test("support overview and ticket form show action-oriented guidance", async () => {
  const source = await readDashboard();
  assert.match(source, /اگر جواب نگرفتی، تیکت بفرست و پاسخ را همین‌جا پیگیری کن/);
  assert.match(source, /پاسخ‌ها را از همین بخش پیگیری کن/);
  assert.match(source, /سؤال‌های پرتکرار/);
  assert.match(source, /برای دیدن پاسخ‌ها یا فرستادن پیام جدید، تیکت موردنظرت را باز کن/);
  assert.match(source, /تیکت دوباره باز شد؛ می‌توانی گفت‌وگو را ادامه بدهی/);
  assert.match(source, /onClick=\{submitTicket\}/);
  assert.match(source, /supportFaqItems\(paymentGatewayState\)/);
});

test("support ticket metrics keep all three captions in one line", async () => {
  const source = await readDashboard();
  const start = source.indexOf('className="grid w-full max-w-[320px] grid-cols-3');
  const end = source.indexOf('</section>', start);
  assert.ok(start >= 0 && end > start, "support metrics grid must exist");
  const metrics = source.slice(start, end);
  assert.match(metrics, /xl:w-\[320px\] xl:shrink-0/);
  assert.equal((metrics.match(/min-w-0 rounded-\[18px\] bg-white px-1\.5/g) ?? []).length, 3);
  for (const caption of ["تیکت", "در جریان", "بسته‌شده"]) {
    assert.ok(metrics.includes(`className="whitespace-nowrap text-[10px] font-bold leading-5 text-slate-500">${caption}</p>`), `caption must not wrap: ${caption}`);
  }
});
