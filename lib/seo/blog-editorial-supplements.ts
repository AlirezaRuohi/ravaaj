type EditorialSupplement = { question: string; answer: string; steps?: readonly string[]; sources?: readonly { title: string; url: string }[]; related: { href: string; label: string } };

const supplements: Record<string, EditorialSupplement> = {
  "get-first-100-users": {
    question: "چگونه اولین کاربران محصول را بدون تبلیغات جذب کنیم؟",
    answer: "با گروه کوچکی از کاربران هدف شروع کنید، مشکل واقعی آن‌ها را بشناسید و به‌صورت مستقیم و شخصی محصول را معرفی کنید. سپس کمک کنید به اولین نتیجه ارزشمند برسند، بازخورد بگیرید و کانال‌هایی را تکرار کنید که کاربر فعال می‌آورند؛ تعداد ثبت‌نام به تنهایی کافی نیست.",
    related: { href: "/launch", label: "راهنمای لانچ و رشد محصول" },
  },
  "why-iranian-digital-products-go-unnoticed": {
    question: "چرا محصول دیجیتال خوب لزوماً دیده نمی‌شود؟",
    answer: "کیفیت فنی به تنهایی مسیر دسترسی به مشتری را نمی‌سازد. معرفی نامفهوم، شناخت ناکافی مخاطب و نبود کانال توزیع مناسب می‌توانند مانع کشف محصول شوند. این‌ها علت‌های احتمالی‌اند، نه نتیجه یک سرشماری از بازار ایران.",
    related: { href: "/guide/discover-iranian-digital-tools", label: "راهنمای کشف محصولات دیجیتال ایرانی" },
  },
  "validate-problem-before-mvp": {
    question: "چطور قبل از ساخت MVP مسئله را اعتبارسنجی کنیم؟",
    answer: "با کاربران هدف درباره تجربه‌های واقعی گذشته گفت‌وگو کنید، هزینه و تکرار مسئله و راه‌حل فعلی را ثبت کنید و فرضیه‌ای مشخص برای آزمایش بسازید. پیش از توسعه بیشتر، با یک نمونه کوچک بررسی کنید آیا کاربر واقعاً حاضر است روش فعلی خود را تغییر دهد.",
    steps: [
      "گروه هدف و مسئله را در یک جمله مشخص کنید.",
      "از آخرین تجربه واقعی، راه‌حل فعلی و هزینه آن بپرسید؛ سؤال فرضی درباره خرید نپرسید.",
      "شواهد موافق و مخالف فرضیه را ثبت کنید و معیار موفقیت آزمایش را از پیش تعیین کنید.",
      "با یک نمونه کوچک یا اجرای دستی راه‌حل، رفتار واقعی را بسنجید و بر اساس نتیجه تصمیم بگیرید.",
    ],
    sources: [
      { title: "Y Combinator — Startup School: مصاحبه با کاربران", url: "https://www.ycombinator.com/blog/startup-school-week-1-recap-kevin-hale-and-eric-migicovsky/" },
      { title: "Y Combinator — How to plan an MVP", url: "https://www.ycombinator.com/library/6f-how-to-plan-an-mvp" },
    ],
    related: { href: "/needs", label: "بررسی نیازهای واقعی ثبت‌شده در رواج" },
  },
};

export function getEditorialSupplement(slug: string): EditorialSupplement | undefined {
  return Object.prototype.hasOwnProperty.call(supplements, slug) ? supplements[slug] : undefined;
}
