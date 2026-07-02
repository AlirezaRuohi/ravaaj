// اسلاگِ خوانا می‌سازد — حروفِ فارسی/لاتین/عدد را نگه می‌دارد و فقط فاصله‌ها را به
// «-» تبدیل و نویسه‌های نامعتبرِ URL را حذف می‌کند. اسلاگِ فارسی در URL کاملاً کار
// می‌کند به‌شرطی که هنگامِ خواندنِ پارامتر با decodeSlug رمزگشایی شود (Next پارامتر را
// به‌صورتِ percent-encoded می‌دهد). اگر چیزی نماند، به `${prefix}-${timestamp}` برمی‌گردد.
// نسخهٔ نمایشی (برای پیش‌نمایشِ زندهٔ فرم‌ها): اگر خالی شد، رشتهٔ خالی برمی‌گرداند.
export function previewSlug(value: string): string {
  return (value ?? "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[‌‍‎‏]/g, "") // ZWNJ + نشانه‌های جهت
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "") // حروف (شاملِ فارسی) + عدد + خط‌تیره
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

export function slugify(value: string, fallbackPrefix = "item"): string {
  return previewSlug(value) || `${fallbackPrefix}-${Date.now()}`;
}

// پارامترِ مسیرِ Next برای اسلاگِ غیر-ASCII به‌صورت percent-encoded می‌آید (گاهی حتی
// دو بار). این تابع تا رسیدن به شکلِ پایدار رمزگشایی می‌کند تا با اسلاگِ ذخیره‌شده در
// دیتابیس مطابقت کند. برای اسلاگِ ASCII (بدون %) همان ورودی برمی‌گردد.
export function decodeSlug(raw: string): string {
  let s = raw ?? "";
  for (let i = 0; i < 3 && /%[0-9a-fA-F]{2}/.test(s); i++) {
    try {
      const d = decodeURIComponent(s);
      if (d === s) break;
      s = d;
    } catch {
      break;
    }
  }
  return s;
}
