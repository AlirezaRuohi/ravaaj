/**
 * Search-intent copy for three verified, publicly listed products with actual
 * GSC impressions. Keep this deliberately narrow: owner-edited product data
 * must win if the product or its described purpose changes.
 *
 * Source review: public /products pages on 2026-11-22.
 * Never use this module to alter product bodies, robots, or canonical URLs.
 */
export type SearchIntentProduct = {
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
};

export type VerifiedProductSearchSnippet = {
  title: string;
  description: string;
  guideLabel: string;
};

const compact = (value: string) => value.replace(/[\s\u200c\u200f]+/g, "").toLocaleLowerCase("fa-IR");

export function getVerifiedProductSearchSnippet(
  product: SearchIntentProduct,
): VerifiedProductSearchSnippet | null {
  const name = compact(product.name);
  const summary = `${product.tagline ?? ""} ${product.description ?? ""}`;

  if (
    product.slug === "کوییز-آف-ترونز-quiz-of-thrones"
    && name.includes(compact("کوییز آف ترونز"))
    && summary.includes("دانستنی")
    && summary.includes("دوئل")
  ) {
    return {
      title: "کوییز آف ترونز | بازی دانستنی و رقابت آنلاین | رواج",
      description: "کوییز آف ترونز (Quiz of Thrones) بازی دانستنی آنلاین با دوئل یک‌به‌یک، تورنمنت چندنفره و رقابت موضوعی است. امکانات و لینک بازی را در رواج ببینید.",
      guideLabel: "راهنمای انتخاب بازی دانستنی و مقایسه محصولات",
    };
  }

  if (
    product.slug === "زرین-چارت"
    && name.includes(compact("زرین چارت"))
    && summary.includes("طلا")
    && summary.includes("نمودار")
  ) {
    return {
      title: "زرین چارت | قیمت طلا و دلار، نمودار و تحلیل بازار | رواج",
      description: "زرین چارت (ZarinChart) ابزار فارسی نمایش قیمت طلا، دلار و رمزارز با نمودارهای تعاملی و تحلیل تکنیکال است. امکانات، مدل دسترسی و لینک رسمی را در رواج بررسی کنید.",
      guideLabel: "راهنمای مقایسه ابزارهای مالی و محصولات دیجیتال",
    };
  }

  if (
    product.slug === "فولیتا"
    && name.includes(compact("فولیتا"))
    && summary.includes("هوش مصنوعی")
    && summary.includes("کتاب")
  ) {
    return {
      title: "فولیتا | ساخت کتاب و فایل PDF با هوش مصنوعی | رواج",
      description: "فولیتا ابزار ساخت و فروش کتاب دیجیتال با هوش مصنوعی است؛ از پیشنهاد عنوان و فصل‌بندی تا آماده‌سازی جلد، فایل PDF و فروشگاه اختصاصی. امکاناتش را در رواج ببینید.",
      guideLabel: "راهنمای بررسی ابزارهای ساخت کتاب و تولید محتوا",
    };
  }

  return null;
}
