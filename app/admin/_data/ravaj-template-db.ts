// این فایل قبلاً خالی بود و باعث خطای «is not a module» در کل پنل ادمین می‌شد.
// تعریف واقعی دیتابیس قالبی ادمین در مسیر api/admin/_mock قرار دارد؛ اینجا فقط آن را
// re-export می‌کنیم تا کامپوننت‌های ادمین (که type های EntityKind و RavajTemplateDb را
// از همین مسیر import می‌کنند) بدون تغییر کار کنند و منبع داده واحد بماند.
export * from "../../api/admin/_mock/ravaj-template-db";
