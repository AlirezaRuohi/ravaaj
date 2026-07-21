# گزارش سخت‌سازی کیف پول و پرداخت

تاریخ: 2026-07-21

## نتیجه معماری

جریان اصلی پرداخت کیف پولی و ترکیبی اکنون این قرارداد را اجرا می‌کند:

```text
Payment(created/pending_gateway)
        ↓
WalletReservation(active)
        ↓
نتیجه معتبر و یکتای درگاه
        ↓
موفق: commit رزرو + ثبت debit در ledger + ثبت allocation
ناموفق: release رزرو بدون کاهش cash/bonus
```

هیچ سهم کیف پولی پیش از نتیجه موفق پرداخت از موجودی واقعی کم نمی‌شود.

## قواعد غیرقابل‌نقض

1. فقط `WalletLedgerService` اجازه تغییر `WalletAccount` را دارد.
2. هر تغییر واقعی موجودی باید در همان تراکنش دیتابیس یک `WalletTransaction` بسازد.
3. `WalletTransaction` و `PaymentAllocation` در دیتابیس append-only هستند.
4. `User.credit` فقط ورودی مهاجرت قدیمی است؛ UPDATE و INSERT غیرصفر آن با Trigger دیتابیس رد می‌شود.
5. سهم‌های `wallet_bonus`، `wallet_cash` و `gateway` از رکورد رزرو/پرداخت در دیتابیس ساخته می‌شوند؛ ورودی کلاینت معتبر شمرده نمی‌شود.
6. Refund کامل همیشه به همان منبع اولیه برمی‌گردد.
7. رزرو نقدی یا هدیه نمی‌تواند از موجودی همان bucket بیشتر شود.
8. Callback تکراری با همان provider/eventKey فقط در صورت یکسان‌بودن payment، outcome و payload پذیرفته می‌شود؛ Callback متناقض رد می‌شود.

## تغییرهای اصلی

### پرداخت اتمیک

- مسیر برداشت مستقیم `debitWalletForPayment` حذف شد.
- `reserveWalletForPayment` موجودی را فقط رزرو می‌کند.
- `finalizePaymentAttempt` در موفقیت رزرو را commit و در شکست آن را release می‌کند.
- نهایی‌سازی پرداختی با روش `wallet`/`mixed` بدون رزرو معتبر به‌صورت fail-closed متوقف می‌شود.
- انقضای رزرو، پرداخت را failed می‌کند و در صورت ثبت موفقیت درگاه، `gatewayRefundRequired` را برای بازگشت بانکی علامت می‌زند.
- پرداخت ناموفق allocation مالی نمی‌سازد، چون وجهی واقعاً دریافت نشده است.

### مهاجرت اعتبار قدیمی

- `PaymentMethod.credit` از Schema و enum دیتابیس حذف شد؛ رکوردهای تاریخی به `wallet` نگاشت می‌شوند.
- `ensureWalletAccount` فقط هنگام ساخت نخستین حساب کیف پول، `User.credit` را می‌خواند.
- بعد از آن، `User.credit` نه mirror است و نه مسیر نوشتن دارد.
- خروجی‌های قدیمی پنل که هنوز نام `credit` دارند، صرفاً alias نمایشی `WalletAccount.bonusBalance` هستند.

### Ledger و Refund

- عملیات شارژ، پرداخت، آزادسازی رزرو، Refund، برگشت شارژ، پاداش دعوت، تنظیم ادمین و ادغام حساب از Ledger مرکزی عبور می‌کنند.
- `buildPaymentRefundPlan` سیاست واحد بازپرداخت است.
- پرداخت ترکیبی نمونه زیر دقیقاً همان‌طور بازمی‌گردد:

```text
50,000 bonus  → bonus wallet
100,000 cash  → cash wallet
200,000 bank  → gateway refund
```

- بازپرداخت سهم درگاه واقعی بدون ثبت مرجع بازپرداخت خارجی متوقف می‌شود.

### ضدتقلب و Idempotency

- شروع شارژ با توکن HMAC امضاشده و وابسته به user، amount، nonce و expiry انجام می‌شود.
- کلید Idempotency در سرور hash می‌شود و استفاده دوباره آن با body متفاوت پاسخ 409 می‌دهد.
- در شارژ کیف پول، همان توکن امضاشده کلید Idempotency همان تلاش است؛ ارسال مجدد یا reload شارژ دوم ایجاد نمی‌کند.
- Callbackها در `PaymentGatewayEvent` با کلید یکتای `(provider, eventKey)` ثبت می‌شوند.
- IP و device fingerprint برای تلاش‌های حساس ذخیره می‌شود.
- محدودیت‌های user/hour، user/day، IP/hour و device/hour برای شروع و اجرای شارژ اعمال شده‌اند.

### UX کیف پول

- فیلتر و جست‌وجوی تراکنش‌ها
- جزئیات قابل بازشدن هر ردیف
- شناسه پیگیری، کد سفارش و مرجع درگاه
- لینک رسید برای وضعیت‌های نهایی
- نمایش تلاش شارژ pending و failed حتی وقتی موجودی تغییری نکرده است
- نمایش snapshot موجودی و رزرو پس از عملیات
- توضیح روشن درباره غیرقابل‌برداشت‌بودن اعتبار هدیه

## Migration

فایل اصلی:

```text
prisma/migrations/20260721120000_harden_wallet_atomicity/migration.sql
```

این Migration موارد زیر را اضافه می‌کند:

- جدول `payment_gateway_events`
- حذف مقدار `credit` از `PaymentMethod`
- Triggerهای فقط‌خواندنی `users.credit` برای UPDATE و INSERT غیرصفر
- Triggerهای append-only برای ledger و allocations
- قیود مثبت‌بودن مبلغ و non-negative بودن snapshotها
- قید `reservedCash <= cashBalance` و `reservedBonus <= bonusBalance`
- اصلاح قید هدف پرداخت برای `wallet_topup`

قیود مربوط به داده‌های تاریخی با `NOT VALID` اضافه شده‌اند: روی تمام INSERT/UPDATEهای جدید اجرا می‌شوند، اما deploy را به تمیزی کامل رکوردهای قدیمی وابسته نمی‌کنند. پس از Reconciliation داده‌های قدیمی، می‌توان آن‌ها را validate کرد:

```sql
ALTER TABLE wallet_accounts VALIDATE CONSTRAINT wallet_accounts_balance_invariants_check;
ALTER TABLE wallet_transactions VALIDATE CONSTRAINT wallet_transactions_direction_check;
ALTER TABLE wallet_transactions VALIDATE CONSTRAINT wallet_transactions_snapshot_nonnegative_check;
ALTER TABLE wallet_transactions VALIDATE CONSTRAINT wallet_transactions_positive_amount_check;
ALTER TABLE wallet_reservations VALIDATE CONSTRAINT wallet_reservations_positive_amount_check;
ALTER TABLE payment_allocations VALIDATE CONSTRAINT payment_allocations_positive_amount_check;
ALTER TABLE payments VALIDATE CONSTRAINT payments_single_payable_target;
```

## راه‌اندازی و بررسی

در محیط دارای Node.js 24، وابستگی‌ها و PostgreSQL:

```bash
yarn install --frozen-lockfile
yarn db:generate
yarn db:deploy
yarn typecheck
yarn test:unit
RUN_DB_INTEGRATION_TESTS=1 yarn test:integration
```

پیش از Migration در Production از دیتابیس Backup بگیرید. پس از deploy، تعداد رزروهای active منقضی و پرداخت‌های دارای `gatewayRefundRequired` باید در مانیتورینگ مالی بررسی شود.

## اتصال درگاه واقعی

Adapter هر درگاه باید این ترتیب را رعایت کند:

1. امضا/توکن Callback را با SDK یا مستندات رسمی همان درگاه verify کند.
2. در یک تراکنش دیتابیس `claimGatewayCallback` را اجرا کند.
3. `finalizePaymentAttempt` را فقط با paymentId و outcome اجرا کند.
4. `markGatewayCallbackProcessed` را در همان تراکنش ثبت کند.
5. اگر پرداخت با `gatewayRefundRequired` بسته شد، بازپرداخت بانکی را اجرا و مرجع خارجی را ثبت کند.

هیچ Adapterی نباید مبلغ cash/bonus یا allocation را از پارامتر Callback یا مرورگر بپذیرد.

## تست‌های مالی اضافه‌شده

`tests/integration/wallet-finance.test.ts` سناریوهای زیر را پوشش می‌دهد:

- شارژ موفق
- Callback تکراری شارژ
- پرداخت کامل با کیف پول
- پرداخت ترکیبی موفق
- پرداخت ترکیبی ناموفق و آزادشدن رزرو
- Refund ترکیبی با بازگشت دقیق bucketها
- دو پرداخت هم‌زمان با یک موجودی
- ادغام دو حساب دارای کیف پول
- کاهش اعتبار توسط Admin در حضور رزرو فعال

همچنین `wallet-financial-boundaries.test.mjs` هر نوشتن مستقیم موجودی خارج از Ledger، بازگشت `PaymentMethod.credit` و مسیر نوشتن روی `User.credit` را در Release Gate رد می‌کند.

## نتیجه بررسی در این محیط

- ۱۴ از ۱۴ تست مرزی مالی مرتبط با کیف پول، Ledger، Migration و مسیر پرداخت موفق بودند.
- بررسی نحوی ۵۰۲ فایل TypeScript/TSX با transpile مستقل TypeScript بدون خطا بود.
- Gate کامل Release پروژه: ۷۵ از ۷۶ تست موفق بود. تنها شکست مربوط به فایل قدیمی و نامرتبط `public/icons/ravaj-install.svg` است که در ZIP ورودی پوشه `public` وجود نداشت.
- تست‌های واقعی PostgreSQL در `tests/integration/wallet-finance.test.ts` اضافه شدند، اما در این محیط به‌دلیل نبود وابستگی‌های نصب‌شده، Node.js 24 و دیتابیس PostgreSQL اجرا نشدند. اجرای آن‌ها پیش از Production الزامی است.
