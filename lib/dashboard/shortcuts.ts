// میان‌برهای «دسترسی سریعِ» داشبورد — کاربر خودش انتخاب می‌کند کدام بخش‌ها اینجا بیایند.
// این فایل «منبعِ حقیقتِ» مقصدهای مجاز است و هم API و هم UI از آن استفاده می‌کنند
// تا انتخاب کاربر واقعی و معتبر ذخیره شود (نه چیزی فیک).

export const SHORTCUT_VIEWS = [
  "products",
  "needs",
  "campaigns",
  "supports",
  "messages",
  "saved",
  "following",
  "reminders",
  "rewards",
  "wallet",
  "payments",
  "badges",
  "account",
  "invite",
  "support",
  "product-submit",
  "need-submit",
  "idea-submit",
  "hamrahi-submit",
] as const;

export type ShortcutView = (typeof SHORTCUT_VIEWS)[number];

export const MAX_SHORTCUTS = 4;

// پیش‌فرضِ کاربرِ تازه — همان میان‌برهای ثبتِ قبلی تا رفتار عوض نشود.
export const DEFAULT_SHORTCUTS: ShortcutView[] = [
  "product-submit",
  "need-submit",
  "idea-submit",
  "hamrahi-submit",
];

const ALLOWED = new Set<string>(SHORTCUT_VIEWS);

/** ورودی کاربر را پاک می‌کند: فقط مقصدهای مجاز، بدون تکرار، حداکثر MAX_SHORTCUTS تا. */
export function sanitizeShortcuts(input: unknown): ShortcutView[] {
  if (!Array.isArray(input)) return [];
  const out: ShortcutView[] = [];
  for (const v of input) {
    if (typeof v === "string" && ALLOWED.has(v) && !out.includes(v as ShortcutView)) {
      out.push(v as ShortcutView);
      if (out.length >= MAX_SHORTCUTS) break;
    }
  }
  return out;
}

/** میان‌برهای ذخیره‌شده را برمی‌گرداند؛ اگر خالی/نامعتبر بود، پیش‌فرض. */
export function resolveShortcuts(input: unknown): ShortcutView[] {
  const clean = sanitizeShortcuts(input);
  return clean.length > 0 ? clean : DEFAULT_SHORTCUTS;
}
