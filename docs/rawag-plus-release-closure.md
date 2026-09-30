# Rawag Plus — Final Release Closure

تاریخ: ۳۰ سپتامبر ۲۰۲۶

## وضعیت

فازهای ۰ تا ۶ از نظر توسعه، hardening و آماده‌سازی release روی شاخهٔ `feat/rawag-plus-phase1-core-20260930` بسته شده‌اند. این سند به معنی merge یا انتشار Production نیست.

## Evidence

- آخرین SHA تأییدشده قبل از closure: `81ddf1421ced45ad941fc37306da99d0731a3892`
- Preview: `dpl_BsHP8nKsUZk4mgq9aFzrGE7fXccA`
- Vercel state: `READY`
- Runtime error/fatal: هیچ موردی در بازهٔ بررسی ثبت نشد.
- Vercel Preview build pipeline: lint، typecheck، unit tests، quality guards و Next build.
- GitHub Actions: job `quality` قبل از اجرای step و بدون runner متوقف شد؛ `steps=[]` و `runner_id=0`. بنابراین نتیجهٔ آن evidence شکست برنامه نیست، ولی rerun سبز پیش از Production لازم است.
- `master` هنگام closure: `a7bc99fdf4acb30b6d8d47f62bb04f3b7f3705bb`.
- Production database: بدون تغییر از سمت این closure.
- Production migrations: از سمت این closure اجرا نشده‌اند.
- Sales/Gift flags: از سمت این closure تغییر نکرده‌اند.

## Scope frozen for release

Release package شامل قرارداد Free/Plus، timeline خرید، gift provenance، quotaهای اعضا/گالری/storage، maker analytics، Growth Tools، Revenue Center، Billing history، Admin Plus operations، observability، integration contracts، preflight، backup/migration rehearsal، security smoke و rollback runbook است.

هیچ قابلیت جدیدی بعد از این closure نباید وارد همین release شود مگر با بازکردن دوباره release scope و اجرای gateهای build/test مربوطه.

## Production-only gates

Production release فقط با این ترتیب مجاز است:

1. GitHub CI برای SHA نهایی با runner واقعی اجرا و سبز شود.
2. backup/restore migration rehearsal موفق شود.
3. `rawag-plus:preflight:production` سبز شود.
4. release-database workflow با SHA دقیق اجرا شود.
5. application deploy و post-deploy smoke موفق شوند.
6. Admin Plus review انجام شود.
7. Gift و Sales فقط با تصمیم جداگانه و بعد از gateهای بالا فعال شوند.

## Safety

- از `prisma migrate reset` یا seed destructive برای Production استفاده نشود.
- rollback عادی با خاموش‌کردن Sales/Gift و rollback application انجام شود؛ migration افزایشی Plus به‌شکل destructive down نشود.
- این closure مجوز merge به `master` یا تغییر Production DB محسوب نمی‌شود.
