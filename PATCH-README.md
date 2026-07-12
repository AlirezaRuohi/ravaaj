# اصلاح خطاهای TypeScript دیپلوی

1. محتوای ZIP را در ریشه پروژه Extract و Replace کنید.
2. اجرا کنید:

```bash
node APPLY_PATCH.mjs
```

3. تغییرات را Commit و Push کنید و دوباره Deploy بگیرید.

این Patch فقط خطاهای TypeScript گزارش‌شده در Build را اصلاح می‌کند و مسیر پرداخت تستی را تغییر نمی‌دهد.
`package-lock.json` نیز برای جلوگیری از ترکیب npm و Yarn توسط اسکریپت حذف می‌شود.
