export type ProductMetadataOverride = {
  description: string;
};

const PRODUCT_METADATA_OVERRIDES: Readonly<Record<string, ProductMetadataOverride>> = {
  "آشپزخانه-من": {
    description: "آشپزخانه من برای برنامه‌ریزی غذایی و مدیریت مواد کابینت طراحی شده است؛ امکانات آشپزیار و شیوه استفاده را در معرفی رواج بررسی کنید.",
  },
  "ساخت-نرم‌افزار-با-هوش-مصنوعی": {
    description: "این صفحه محصولی برای طراحی اپلیکیشن با هوش مصنوعی را معرفی می‌کند؛ کاربرد، امکانات اعلام‌شده و مسیر دسترسی را در رواج بررسی کنید.",
  },
  taskflow: {
    description: "TaskFlow را برای مدیریت پروژه، پیگیری وظایف و همکاری تیمی بشناسید؛ معرفی محصول و اطلاعات دسترسی را در رواج بخوانید.",
  },
  "toranj-virtual-exhibition": {
    description: "نمایشگاه مجازی ترنج برای ساخت تور و معرفی آنلاین کسب‌وکارهاست؛ امکانات نمایش و شرایط استفاده را در معرفی رواج بررسی کنید.",
  },
};

export function getProductMetadataOverride(slug: string): ProductMetadataOverride | undefined {
  return PRODUCT_METADATA_OVERRIDES[slug];
}
