export type ProductMetadataOverride = { description: string };

const PRODUCT_METADATA_OVERRIDES: Record<string, ProductMetadataOverride> = {
  "آشپزخانه-من": {
    description: "آشپزخانه من با برنامه غذایی، مدیریت مواد کابینت و آشپزیار به برنامه‌ریزی آشپزی کمک می‌کند؛ معرفی، امکانات و راه دسترسی به این محصول را در رواج ببینید.",
  },
  "تقویم-هوشمند-برهه": {
    description: "تقویم هوشمند برهه تقویم‌های نمایشگاهی، ورزشی و مالی را در یک تقویم یکپارچه جمع می‌کند و ابزارهای روزمره را کنار آن ارائه می‌دهد.",
  },
  "ساخت-نرمافزار-با-هوش-مصنوعی": {
    description: "این محصول برای ساخت نرم‌افزار با هوش مصنوعی معرفی شده است؛ کاربردها، امکانات اعلام‌شده و مسیر دسترسی را در رواج بررسی کنید.",
  },
  taskflow: {
    description: "TaskFlow ابزار مدیریت پروژه و وظایف است؛ پروژه‌ها را سازمان‌دهی کنید، کارها را پیگیری کنید و روند همکاری تیم را در یک محیط یکپارچه ببینید.",
  },
  "toranj-virtual-exhibition": {
    description: "نمایشگاه مجازی ترنج (TPAN) برای ساخت تور و غرفه آنلاین به کسب‌وکارها کمک می‌کند؛ تصاویر پانوراما، گالری، ویدیو و فایل PDF را در معرفی آن ببینید.",
  },
};

function normalizeProductSlug(value: string): string {
  return value.normalize("NFKC").replace(/\u200c/g, "").trim().toLocaleLowerCase("fa-IR");
}

export function getProductMetadataOverride(slug: string): ProductMetadataOverride | null {
  return PRODUCT_METADATA_OVERRIDES[normalizeProductSlug(slug)] ?? null;
}
