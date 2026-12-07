export const DISCOVERY_GUIDE_SEO_TITLE = "راهنمای انتخاب محصولات دیجیتال ایرانی | رواج";
export const DISCOVERY_GUIDE_SEO_DESCRIPTION = "معیارهای انتخاب محصولات دیجیتال ایرانی را بخوانید؛ از تناسب با نیاز و هزینه تا امنیت، پشتیبانی و مقایسه ابزارهای آنلاین و اپلیکیشن‌ها.";
export const TERMS_SEO_DESCRIPTION = "قوانین و شرایط استفاده از رواج را بخوانید؛ از ساخت حساب و انتشار محصول تا همراهی، پرداخت، بازگشت وجه، حریم خصوصی و مسئولیت کاربران.";

const NEED_SEO_TITLE_OVERRIDES: Record<string, string> = {
  "ارتباط مستقیم دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه": "ارتباط دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه",
};

export function getNeedSeoTitle(title: string): string {
  const normalized = title.trim().replace(/\s+/g, " ");
  return NEED_SEO_TITLE_OVERRIDES[normalized] || normalized;
}
