# Rawag — Phase 2 Architecture and Performance Patch

این Patch باید روی **نسخه کامل فاز اول** اعمال شود و شامل تغییرات معماری و کارایی فاز دوم است.

## پوشش این بسته

- صفحه‌بندی، جست‌وجو، فیلتر و مرتب‌سازی سمت سرور برای محصولات و محتوای ادمین
- Pagination مشترک و Debounce جست‌وجو
- حذف Hydration سراسری دیتابیس از پنل ادمین
- Query مستقیم و صفحه‌بندی‌شده برای `AdminRecord`
- Full-text search محدود و ایندکس‌شده به‌جای `data::text ILIKE`
- ایندکس‌های عملیاتی برای فهرست‌های ادمین
- ستون نرمال‌شده و ایندکس‌شده `Need.contentKind`
- حذف محاسبه رتبه جهانی از فهرست صفحه‌بندی‌شده نیازها
- استخراج ابزارهای مشترک فرم و مجموعه‌های داشبورد
- تست مستقل Parser و Pagination درخواست‌های ادمین

## فایل‌های تغییرکرده

- `.env.example`
- `app/(dashboard)/me/_components/DashboardCollectionUi.tsx`
- `app/(dashboard)/me/page.tsx`
- `app/admin/_components/AdminPagination.tsx`
- `app/admin/_components/ContentAdminClient.tsx`
- `app/admin/_components/EntityListClient.tsx`
- `app/admin/_components/ProductAdminClient.tsx`
- `app/admin/_hooks/useDebouncedValue.ts`
- `app/admin/_lib/admin-form-utils.ts`
- `app/api/admin/[[...route]]/route.ts`
- `components/creator/IdeaSubmitForm.tsx`
- `lib/admin/content-management.ts`
- `lib/admin/list-query.test.ts`
- `lib/admin/list-query.ts`
- `lib/admin/product-management.ts`
- `lib/admin/store.ts`
- `lib/data/needs.ts`
- `package.json`
- `prisma/migrations/20260714090000_admin_operational_query_indexes/migration.sql`
- `prisma/schema.prisma`
- `PHASE2_CHANGES.md`
- `PATCH-MANIFEST.md`

## استقرار

1. فایل‌های Patch را با حفظ مسیر روی پروژه فاز اول جایگزین کن.
2. از دیتابیس نسخه پشتیبان بگیر.
3. `yarn install --frozen-lockfile` را اجرا کن.
4. `yarn ci:quality` را اجرا کن.
5. `yarn db:deploy` را اجرا کن.
6. پنل ادمین و صفحه‌بندی‌ها را Smoke Test کن.
