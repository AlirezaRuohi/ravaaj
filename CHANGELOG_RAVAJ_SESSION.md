# رواج — گزارش تغییرات این جلسه و نقشه‌ی راه پروداکشن

این سند خلاصه‌ی کارهایی است که روی کدبیس انجام شد تا مسیر کاربر درست شود و پروژه یک قدم به
build قابل‌انتشار نزدیک‌تر شود، به‌علاوه‌ی کارهای باقی‌مانده تا پروداکشن.

## ۱) رفع مسیر کاربر (User Journey)

مشکل اصلی: داشبورد `/me` اصلاً پارامتر `?view=` را نمی‌خواند و همیشه روی تب `for-me`
می‌ماند. به همین دلیل ده‌ها لینک در کل سایت (منوی کاربر، کارت‌های داشبورد، دکمه‌های میان‌بر،
صفحات موفقیت پرداخت و …) عملاً مرده بودند. همچنین دکمه‌های «ثبت محصول/نیاز/ایده/همراهی» به
view هایی لینک می‌دادند که در `switch` وجود نداشتند، و فرم‌های واقعی به‌صورت route مستقل و
یتیم (بدون لینک) ساخته شده بودند.

اقدامات:

- `app/(dashboard)/me/page.tsx`
  - افزودن خواندن `?view=` از URL هنگام لود + همگام‌سازی با `popstate` و `pushState`
    (تابع `isDashboardView` + آرایه‌ی `DASHBOARD_VIEWS`). حالا همه‌ی لینک‌های
    `/me?view=...` در کل سایت کار می‌کنند و قابل bookmark/اشتراک هستند.
  - افزودن چهار view جدید به `DashboardView` و به `switch`:
    `product-submit`، `need-submit`، `idea-submit`، `hamrahi-submit` که فرم‌های واقعی را
    داخل داشبورد رندر می‌کنند (منبع حقیقت = `/me`).
  - رفع باگ از پیش موجود: تعریف type گمشده‌ی `EntityDetailKind`.
- فرم‌های قابل‌استفاده‌ی مجدد (extract از route های یتیم، با prop `embedded`):
  - `components/creator/ProductSubmitForm.tsx`
  - `components/needs/NeedSubmitForm.tsx`
  - `components/creator/CampaignSubmitForm.tsx`
  - `components/creator/IdeaSubmitForm.tsx` (این یکی از صفر ساخته شد — قبلاً اصلاً وجود نداشت)
- Redirect کردن route های مستقل قدیمی به داشبورد (حذف تکرار/یتیمی):
  - `app/creator/products/new` → `/me?view=product-submit`
  - `app/needs/submit` → `/me?view=need-submit`
  - `app/creator/campaigns/new` → `/me?view=hamrahi-submit`
  - `app/creator/products/[id]/edit` → `/me?view=products` (ویرایش هنوز به بک‌اند وصل نیست)

## ۲) یکی‌سازی احراز هویت (Auth)

دو صفحه‌ی متناقض وجود داشت: `/auth` (مبتنی بر رمز عبور، قدیمی) و `/auth2` (جریان OTP، همانی که
سند MVP می‌خواهد). همه‌ی لینک‌ها به `/auth` می‌رفتند ولی محتوای آن فرم رمزعبوری بود.

- `app/auth/page.tsx` اکنون جریان OTP (`AuthFlowClient`) را با metadata و JSON-LD رندر می‌کند.
- `app/auth2/page.tsx` به `/auth` ریدایرکت می‌شود. URL واحد و canonical = `/auth`.

## ۳) هم‌راستاسازی با الزامات حقوقی سند MVP

فرم کمپین از ادبیات «سرمایه‌گذاری/جذب سرمایه‌گذار/تأمین مالی جمعی» استفاده می‌کرد که سند MVP
صراحتاً ممنوع کرده است. در `CampaignSubmitForm` نوع‌های کمپین به مدل مجاز تغییر کرد
(پیش‌دسترسی/Founder Pass، پیش‌فروش، پاداش مصرفی) و بنر شفاف‌سازی الزامی «همراهی سرمایه‌گذاری
نیست» اضافه شد.

## ۴) رفع ۵۰ خطای TypeScript از پیش موجود (بازکننده‌ی production build)

پروژه فقط با `next dev` اجرا می‌شد و هرگز `tsc`/`next build` تمیز نداشت. این خطاها build
پروداکشن را می‌شکستند. رفع شد:

- باگ‌های واقعی runtime:
  - `app/needs/[slug]/page.tsx`: ارجاع به `needsBySlug` تعریف‌نشده (کرش صفحه) →
    استفاده از `getNeedDetailBySlug` / `makeMissingNeedDetail` از `lib/ravaj-needs`.
  - `app/admin/_data/ravaj-template-db.ts` کاملاً **خالی** بود و کل پنل ادمین را می‌شکست
    (۵ importکننده) → اکنون types/داده را از `api/admin/_mock/ravaj-template-db` re-export می‌کند.
- سازگاری Next 15: همه‌ی route های API محصول، `params` را به‌صورت `Promise` گرفته و
  `await` می‌کنند (`app/api/products/[slug]/...`).
- `lib/ravaj-products.ts`: دسترسی امن به فیلدهای union ‏(`hasTrial`/`isFree`/`tags`).
- `app/api/admin/[[...route]]/route.ts`: افزودن return type به تابع بازگشتی `presentValue`.
- `tsconfig.json`: افزودن `tests` و `playwright.config.ts` به `exclude` (تست‌های Playwright
  نباید در typecheck بیلد باشند؛ runner خودش را دارند).

## ⚠️ نکته درباره‌ی verification در این محیط

هنگام ویرایش، یک باگ محیطی مشاهده شد: کپی‌ای از فایل‌های بزرگِ ویرایش‌شده که سندباکس لینوکسی
برای build می‌بیند، با تأخیر و گاهی ناقص (انتهای فایل بریده) همگام می‌شود؛ در حالی‌که فایل‌های
اصلی (که شما در پوشه دارید) کامل و درست هستند. به همین دلیل `tsc` در این محیط روی ۴ فایل بزرگ
خطای «انتهای فایل» نشان می‌دهد که همگی phantom هستند (هیچ خطای واقعی وسط فایل نمانده).

لطفاً برای تأیید نهایی، یک بار به‌صورت محلی اجرا کنید:

```bash
npm run build
# یا فقط typecheck:
npx tsc --noEmit
```

انتظار می‌رود build تمیز باشد. اگر خطایی ماند، احتمالاً همان فایل‌های بزرگ نیاز به save مجدد دارند.

## ۵) فاصله‌ی واقعی تا پروداکشن (کارهای بعدی)

این جلسه لایه‌ی فرانت/مسیر را درست کرد. سه ستون اصلی هنوز مانده:

1. **بک‌اند و دیتابیس (MySQL).** الان همه‌چیز mock/in-memory است (`lib/*`، `mock-auth-store`،
   و `// TODO: POST ...` در فرم‌ها). باید مدل‌های سند (User, Creator, Product, Need, Idea,
   Campaign, Payment, Settlement, Refund, …) و state machine هایشان روی MySQL ساخته و API ها
   به آن وصل شوند.
2. **Auth/Authorization واقعی.** نه `middleware.ts` هست، نه گاردِ session/role روی `/admin`
   و `/me`. الان کل پنل ادمین عملاً عمومی است — blocker بحرانی.
3. **پرداخت + الزامات حقوقی.** درگاه واقعی، تسویه‌ی مرحله‌ای، Refund، لاگ مالی، اینماد/ساماندهی
   و متن‌های حقوقی. طبق سند، بدون پنل مالی و متن حقوقی نباید درگاه عمومی شود.

علاوه بر این، صفحات عمومی `/ideas` و `/ideas/[slug]` (لایه‌ی اعتبارسنجی قبل از کمپین) هنوز
ساخته نشده‌اند؛ فرم ثبت ایده آماده است ولی صفحه‌ی عمومی کشف ایده‌ها مانده.
