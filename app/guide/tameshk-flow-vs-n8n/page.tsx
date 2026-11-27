import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSiteUrl } from "@/lib/site-url";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const PATH = "/guide/tameshk-flow-vs-n8n";
const URL = `${getPublicSiteUrl()}${PATH}`;
const TITLE = "مقایسه تمشک فلو و n8n | اتوماسیون ابری یا نصب شخصی؟ | رواج";
const DESCRIPTION = "تمشک فلو، n8n Cloud و n8n نصب شخصی را از نظر میزبانی، هزینه، مدیریت سرور و کنترل داده مقایسه کنید؛ با منابع و محدودیت‌های بررسی.";
const productPath = "/products/تمشک-فلو";
const sources = [
  { label: "معرفی تمشک فلو در رواج (اطلاعات اعلام‌شده محصول)", href: productPath },
  { label: "وب‌سایت تمشک فلو (برای بررسی شرایط به‌روز؛ در زمان بررسی در دسترس ابزار نبود)", href: "https://tameshkflow.ir/" },
  { label: "مستندات رسمی نصب و میزبانی n8n", href: "https://docs.n8n.io/deploy/host-n8n.md" },
  { label: "مستندات رسمی n8n Cloud", href: "https://docs.n8n.io/deploy/use-n8n-cloud.md" },
  { label: "پلن‌ها و قیمت‌گذاری رسمی n8n", href: "https://n8n.io/pricing/" },
] as const;
const rows = [
  ["مدل میزبانی", "ابری (طبق معرفی)", "ابری مدیریت‌شده", "زیرساخت انتخابی شما"],
  ["مدیریت سرور", "نیاز ندارد (طبق معرفی)", "نیاز ندارد", "برعهده تیم شما"],
  ["گردش کار بصری", "اعلام شده", "دارد", "دارد"],
  ["مدل هزینه", "پلن شروع رایگان اعلام شده؛ سقف و قیمت تأیید نشده", "دوره آزمایشی و اشتراک؛ قیمت طبق پلن", "نسخه Community بدون هزینه مجوز، تحت شرایط مجوز؛ هزینه زیرساخت و نگهداری جداست"],
  ["پرداخت ریالی", "اعلام شده؛ شرایط تأیید نشده", "تأیید نشده", "وابسته به ارائه‌دهنده زیرساخت و پلن"],
  ["کنترل داده و زیرساخت", "محل ذخیره و سیاست خروجی تأیید نشده", "مدیریت زیرساخت با ارائه‌دهنده؛ شرایط داده را بررسی کنید", "کنترل محل میزبانی؛ مسئولیت امنیت و پشتیبان‌گیری با تیم شما"],
  ["اتصال به سرویس‌ها", "API و وب‌هوک اعلام شده؛ فهرست اتصال‌ها تأیید نشده", "اتصال‌ها بسته به امکانات محصول و پلن", "اتصال‌ها بسته به نسخه و تنظیمات"],
] as const;
const faqs = [
  { q: "آیا تمشک فلو جایگزین کامل n8n است؟", a: "برابری کامل امکانات تأیید نشده است. برای گردش کار موردنیاز، اتصال‌ها، محدودیت اجرا، مدیریت خطا و امکان انتقال داده را جداگانه بررسی کنید." },
  { q: "آیا برای استفاده از n8n همیشه باید سرور بخرم؟", a: "خیر. n8n Cloud نیز سرویس مدیریت‌شده است. در مدل نصب شخصی باید زیرساخت و نگهداری را خودتان تأمین کنید." },
  { q: "کدام گزینه ارزان‌تر است؟", a: "بدون دانستن تعداد اجراها، سقف پلن و هزینه نگهداری نمی‌توان پاسخ قطعی داد. هزینه کل ماهانه را برای یک سناریوی یکسان محاسبه کنید." },
] as const;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: URL },
  openGraph: { title: TITLE, description: DESCRIPTION, url: URL, type: "article", locale: "fa_IR", siteName: "رواج" },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
};

export default function AutomationComparisonPage() {
  const origin = getPublicSiteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Article", "@id": `${URL}#article`, url: URL, headline: TITLE, description: DESCRIPTION, inLanguage: "fa-IR", author: { "@id": `${origin}#organization` }, publisher: { "@id": `${origin}#organization` }, mainEntityOfPage: URL, dateModified: "2026-11-27", citation: sources.filter((source) => !source.href.includes("tameshkflow.ir")).map((source) => source.href.startsWith("/") ? origin + source.href : source.href) },
      { "@type": "BreadcrumbList", "@id": `${URL}#breadcrumb`, itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: origin },
        { "@type": "ListItem", position: 2, name: "راهنمای رواج", item: origin + "/guide" },
        { "@type": "ListItem", position: 3, name: "مقایسه تمشک فلو و n8n", item: URL },
      ] },
    ],
  };
  return (
    <main lang="fa" dir="rtl" className="min-h-screen px-4 pb-16 pt-24 text-right sm:px-6 lg:pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <article className="mx-auto max-w-5xl space-y-8 text-sm leading-8 sm:text-base">
        <nav aria-label="مسیر صفحه" className="flex flex-wrap gap-2 text-sm"><Link href="/">رواج</Link><span>/</span><Link href="/guide">راهنما</Link><span>/</span><span>مقایسه ابزارهای اتوماسیون</span></nav>
        <header className="space-y-4">
          <p className="text-sm font-bold text-violet-600">راهنمای مقایسه محصولات دیجیتال</p>
          <h1 className="text-3xl font-black leading-relaxed sm:text-4xl">مقایسه تمشک فلو و n8n؛ کدام ابزار اتوماسیون مناسب شماست؟</h1>
          <p>برای خودکارسازی کارهای تکراری، تمشک فلو طبق معرفی محصول یک گزینه ابری بومی است. n8n هم نسخه ابری و هم امکان نصب شخصی دارد. تفاوت اصلی را در مسئولیت نگهداری، هزینه کل، اتصال‌ها و کنترل داده بررسی کنید؛ نه صرفاً نام ابزار.</p>
          <p className="text-sm opacity-80">تاریخ بررسی منابع: ۶ آذر ۱۴۰۵ (۲۷ نوامبر ۲۰۲۶). این مطلب مقایسه مستند اطلاعات عمومی است، نه آزمون عملی یا تبلیغ برتری یک محصول. اطلاعات تمشک فلو از معرفی محصول در رواج است؛ وب‌سایت رسمی در این بررسی قابل دریافت نبود.</p>
        </header>
        <section className="space-y-3" aria-labelledby="quick-answer">
          <h2 id="quick-answer" className="text-2xl font-black">پاسخ کوتاه: چه زمانی هر گزینه را بررسی کنیم؟</h2>
          <p>اگر شروع ابری و شرایط پرداخت داخلی برایتان مهم است، تمشک فلو را با یک گردش کار آزمایشی ارزیابی کنید. اگر سرویس مدیریت‌شده با مستندات n8n می‌خواهید، n8n Cloud را بررسی کنید. اگر کنترل محیط اجرا برایتان اولویت دارد و تیم نگهداری دارید، نصب شخصی n8n گزینه قابل بررسی است. هیچ‌کدام بدون بررسی نیاز و شرایط داده، انتخاب قطعی نیستند.</p>
        </section>
        <section className="space-y-3" aria-labelledby="comparison">
          <h2 id="comparison" className="text-2xl font-black">جدول مقایسه تمشک فلو، n8n Cloud و نصب شخصی</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-300/60">
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <caption className="p-3 text-right">مقایسه بر پایه اطلاعات عمومی و مستندات رسمی n8n؛ موارد اعلام‌شده تمشک فلو مستقلاً آزموده نشده‌اند.</caption>
              <thead className="bg-violet-500/10"><tr>{["معیار", "تمشک فلو", "n8n Cloud", "n8n Self-hosted"].map((label) => <th key={label} scope="col" className="p-3 text-right">{label}</th>)}</tr></thead>
              <tbody>{rows.map(([criterion, ...values]) => <tr key={criterion} className="border-t border-slate-300/60"><th scope="row" className="p-3 text-right align-top">{criterion}</th>{values.map((value, index) => <td key={index} className="p-3 align-top">{value}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </section>
        <section className="space-y-3" aria-labelledby="trial">
          <h2 id="trial" className="text-2xl font-black">قبل از انتخاب، یک سناریوی واقعی را امتحان کنید</h2>
          <p>برای نمونه، ثبت یک سفارش آزمایشی را به ارسال اعلان تبدیل کنید. ابتدا با داده ساختگی کار کنید و در هر گزینه، اتصال به API، مدیریت خطا و تلاش مجدد، تاریخچه اجرا، سقف درخواست‌ها، هزینه کل، خروجی گردش کار و حذف داده را بررسی کنید. این سناریو پیشنهاد آزمایش است و موفقیت اجرای آن در تمشک فلو تأیید نشده است.</p>
          <p>در نصب شخصی، زمان نگهداری، امنیت، به‌روزرسانی و بازیابی نسخه پشتیبان را نیز در هزینه کل حساب کنید. در سرویس ابری، سیاست نگهداری اطلاعات و شرایط دسترسی را از ارائه‌دهنده بخواهید.</p>
        </section>
        <section className="space-y-4" aria-labelledby="faq">
          <h2 id="faq" className="text-2xl font-black">پرسش‌های متداول</h2>
          {faqs.map(({ q, a }) => <div key={q} className="space-y-1"><h3 className="font-bold">{q}</h3><p>{a}</p></div>)}
        </section>
        <section className="space-y-3" aria-labelledby="sources">
          <h2 id="sources" className="text-2xl font-black">منابع و محدودیت‌های بررسی</h2>
          <ul className="list-disc space-y-2 pr-6">{sources.map(({ label, href }) => <li key={href}>{href.startsWith("/") ? <Link href={href} className="text-violet-600 underline underline-offset-4">{label}</Link> : <a href={href} className="text-violet-600 underline underline-offset-4">{label}</a>}</li>)}</ul>
          <p>در مرور ۲۷ نوامبر، مستندات میزبانی و نسخه ابری و صفحه قیمت‌گذاری n8n قابل دریافت بودند؛ وب‌سایت اعلام‌شده تمشک فلو در ابزار بررسی قابل دریافت نبود. قیمت دقیق، تعداد اتصال‌ها، مجوز تمشک فلو و محل نگهداری داده تأیید نشده است. وجود گزینه در جدول به معنی توصیه خرید یا تضمین امنیت، عملکرد یا دسترسی نیست.</p>
        </section>
        <nav aria-label="مطالعه مرتبط" className="flex flex-wrap gap-4 border-t border-slate-300/60 pt-5">
          <Link href={productPath} className="font-bold text-violet-600 underline underline-offset-4">معرفی تمشک فلو در رواج</Link>
          <Link href="/guide/discover-iranian-digital-tools" className="font-bold text-violet-600 underline underline-offset-4">راهنمای انتخاب محصول دیجیتال</Link>
          <Link href="/products" className="font-bold text-violet-600 underline underline-offset-4">کشف محصولات ایرانی</Link>
        </nav>
      </article>
    </main>
  );
}
