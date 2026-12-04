export const DISCOVERY_GUIDE_SEO_TITLE = "راهنمای انتخاب محصولات دیجیتال ایرانی | رواج";
export const DISCOVERY_GUIDE_SEO_DESCRIPTION =
  "چطور ابزار، اپلیکیشن یا سرویس SaaS ایرانی مناسب نیازتان را پیدا و مقایسه کنید؟ معیارهای کاربرد، هزینه، امنیت و پشتیبانی را در این راهنما بخوانید.";

export const TERMS_SEO_DESCRIPTION =
  "قوانین رواج درباره حساب کاربری، ثبت و انتشار محصول، همراهی‌ها، پرداخت و کارمزد، بازگشت وجه، حریم خصوصی، شکایت‌ها و مسئولیت کاربران و سازندگان.";

const NEED_SEO_TITLE_OVERRIDES: Readonly<Record<string, string>> = {
  "ارتباط مستقیم دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه":
    "ارتباط دانش‌آموزان و دانشجویان با متخصصان و افراد باتجربه",
};

/** Shortens only the known overlong SEO title; the user-authored page title remains unchanged. */
export function getNeedSeoTitle(title: string): string {
  return NEED_SEO_TITLE_OVERRIDES[title] ?? title;
}
