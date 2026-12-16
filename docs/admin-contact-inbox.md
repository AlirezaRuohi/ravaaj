# صندوق پیام‌های ادمین (`/admin/inbox`)

صندوق ورودی پیام‌های فرم تماس عمومی رواج. این بخش روی جدول موجود
`contact_messages` ساخته شده و داده‌های قبلی را دست‌نخورده نگه می‌دارد.

## معماری

| لایه | مسیر |
| --- | --- |
| صفحه فهرست | `app/admin/inbox/page.tsx` → `InboxClient` |
| صفحه جزئیات | `app/admin/inbox/[id]/page.tsx` → `InboxDetailClient` |
| API فهرست | `GET /api/admin/inbox` |
| API شمارنده | `GET /api/admin/inbox/summary` |
| API جزئیات | `GET /api/admin/inbox/[id]` |
| API وضعیت | `PATCH /api/admin/inbox/[id]` |
| API یادداشت | `POST /api/admin/inbox/[id]/notes` |
| API پیش‌نویس | `POST /api/admin/inbox/[id]/replies` |
| API ارسال | `POST /api/admin/inbox/[id]/replies/[replyId]/send` |

کمک‌تابع‌های مشترک و بدون وابستگی: `lib/admin/contact-inbox.ts`.
اجزای UI مشترک: `app/admin/_components/ContactInboxShared.tsx`.

## چرخه وضعیت

`new` → `read` → `awaiting_reply` → `replied` → `closed`

ستون `status` همچنان رشته آزاد است؛ وضعیت‌های ناشناخته در UI با برچسب خام
نمایش داده می‌شوند و باعث خطا نمی‌شوند. هر تغییر وضعیت یک رکورد در
`contact_message_status_events` و یک رکورد در Audit Log ثبت می‌کند. باز کردن
پیام جدید، یک‌بار آن را به `read` تغییر می‌دهد.

## پاسخ ایمیلی

1. مدیر متن پاسخ را ذخیره می‌کند؛ فقط `contact_message_replies` با وضعیت
   `draft` ساخته/به‌روزرسانی می‌شود و هیچ ایمیلی ارسال نمی‌شود.
2. ارسال واقعی فقط با کلیک روی «ارسال ایمیل پاسخ» و تأیید در دیالوگ انجام
   می‌شود. درخواست باید `confirm: true` و یک `requestId` یکتا داشته باشد.
3. زیرساخت موجود Resend از طریق `sendContactReplyEmail` در
   `lib/communications/email.ts` استفاده می‌شود. نتیجه ارسال در `status`،
   `sentAt`، `attempts` و `lastError` همان رکورد پاسخ ذخیره می‌شود.
4. اگر سرویس ایمیل پیکربندی نشده باشد، پاسخ با وضعیت `failed` و خطای
   `email-not-configured` ذخیره می‌شود و ایمیل ارسال نمی‌شود.
5. `sendRequestId` یکتاست تا کلیک تکراری یا retry همان درخواست، ایمیل دوم
   ارسال نکند.

## امنیت

- همه مسیرها با `getAdminSession` احراز هویت و با `hasPermission` مجوزسنجی
  می‌شوند. کاربر عادی پاسخ 401 می‌گیرد.
- سیاست مسیر `inbox` در `lib/auth/admin-rbac.ts`: خواندن با
  `inbox.view` یا `tickets.manage`، تغییر با `inbox.manage`، ارسال ایمیل با
  `inbox.reply` یا `communications.send_single`.
- همه mutationها `isSameOriginMutation` (CSRF)، محدودیت نرخ و اعتبارسنجی
  ورودی دارند. خروجی در React به‌صورت متن امن رندر می‌شود و ایمیل HTML با
  escape تولید می‌شود.
- یادداشت‌های داخلی فقط در API ادمین برگردانده می‌شوند و در هیچ مسیر عمومی یا
  ایمیل کاربر قرار نمی‌گیرند.
- تغییر وضعیت، یادداشت، پیش‌نویس و ارسال/خطای ارسال در `admin_audit_logs`
  ثبت می‌شوند.

## Migration

`prisma/migrations/20261216120000_contact_message_inbox/migration.sql`

غیرمخرب است: فقط سه جدول جدید (`contact_message_status_events`،
`contact_message_notes`، `contact_message_replies`) با `CREATE TABLE IF NOT EXISTS`
می‌سازد و به جدول `contact_messages` یا داده‌های موجود دست نمی‌زند. هیچ
migration ای به‌صورت خودکار روی محیط Production اجرا نمی‌شود.

## تست

```bash
node --import tsx --test lib/admin/contact-inbox.test.ts
yarn lint:ci
yarn typecheck
yarn build
```
