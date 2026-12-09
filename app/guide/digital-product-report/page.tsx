import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSiteUrl } from "@/lib/site-url";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getEcosystemReport } from "@/lib/seo/ecosystem-report-data";
import { REPORT_PATH, REPORT_TITLE, REPORT_DESCRIPTION } from "@/lib/seo/ecosystem-report";

export const dynamic = "force-dynamic";
const url = getPublicSiteUrl() + REPORT_PATH;
const format = new Intl.NumberFormat("fa-IR");
export async function generateMetadata(): Promise<Metadata> {
  const report = await getEcosystemReport();
  return { title: { absolute: REPORT_TITLE + " | رواج" }, description: REPORT_DESCRIPTION, alternates: { canonical: REPORT_PATH }, robots: { index: !!report && report.products > 0, follow: true }, openGraph: { title: REPORT_TITLE, description: REPORT_DESCRIPTION, url, type: "website", locale: "fa_IR", siteName: "رواج" } };
}
export default async function DigitalProductReportPage() {
  const report = await getEcosystemReport();
  return (
    <main dir="rtl" lang="fa" className="mx-auto min-h-screen max-w-5xl px-4 pb-16 pt-28 sm:px-6">
      <nav aria-label="مسیر صفحه" className="mb-6 text-sm text-violet-700"><Link href="/guide">راهنمای رواج</Link> / آمار محصولات دیجیتال</nav>
      <h1 className="text-3xl font-black leading-relaxed text-slate-950">{REPORT_TITLE}</h1>
      <p className="mt-4 leading-8 text-slate-600">این گزارش فقط نمایی از داده‌های عمومی ثبت‌شده در رواج است؛ آمار کل بازار ایران، تعداد استارتاپ‌های کشور یا ارزیابی کیفیت محصولات نیست.</p>
      {!report ? <p className="mt-8 rounded-xl border border-slate-200 p-5 text-slate-700">در حال حاضر داده‌های کامل گزارش در دسترس نیست. به جای ارائه اعداد ناقص، نمایش آمار متوقف شده است. <Link href="/products" className="font-bold text-violet-700 underline">فهرست محصولات</Link> را ببینید.</p> : <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({
          "@context": "https://schema.org", "@type": "Dataset", "@id": url + "#dataset",
          name: REPORT_TITLE, description: REPORT_DESCRIPTION, url, inLanguage: "fa-IR",
          creator: { "@id": getPublicSiteUrl() + "#organization" },
          distribution: { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: url + "/data.json" },
          variableMeasured: ["تعداد محصولات دیجیتال عمومی واجد شرایط", "تعداد نیازهای عمومی واجد شرایط", "تعداد محصولات بر اساس موضوع", "تعداد رکوردهای فعلاً عمومی بر اساس ماه انتشار"],
          measurementTechnique: "شمارش رکوردهای فعلاً عمومی واجد شرایط، بدون شمارش رکوردهای خصوصی و حذف‌شده؛ ماه‌های کامل میلادی بر اساس UTC.",
        }) }} />
        <p className="mt-4 text-sm text-slate-600">زمان استخراج: <time dateTime={report.asOf}>{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Tehran" }).format(new Date(report.asOf))}</time> (تهران)</p>
        <a href={REPORT_PATH + "/data.json"} download className="mt-3 inline-flex text-sm font-bold text-violet-700 underline underline-offset-4">دریافت داده‌های تجمیعی (JSON)</a>
        <section className="mt-8" aria-labelledby="report-answer">
          <h2 id="report-answer" className="text-xl font-black">در رواج چند محصول و نیاز عمومی ثبت شده است؟</h2>
          <p className="mt-3 leading-8">در زمان استخراج، {format.format(report.products)} محصول دیجیتال عمومی واجد معیارهای معرفی و {format.format(report.needs)} نیاز عمومی واجد شرایط در رواج وجود دارد.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-violet-100 p-5"><p className="text-sm text-slate-600">محصولات واجد شرایط</p><p className="mt-2 text-3xl font-black">{format.format(report.products)}</p></div>
            <div className="rounded-2xl border border-violet-100 p-5"><p className="text-sm text-slate-600">نیازهای عمومی</p><p className="mt-2 text-3xl font-black">{format.format(report.needs)}</p></div>
          </div>
        </section>
        <section className="mt-10" aria-labelledby="report-category">
          <h2 id="report-category" className="text-xl font-black">محصولات به تفکیک موضوع</h2>
          <table className="mt-4 w-full border-collapse text-right text-sm"><caption className="mb-2 text-right text-slate-600">تعداد رکوردهای واجد شرایط فعلی، بدون شمارش تکراری</caption><thead className="bg-slate-50"><tr><th scope="col" className="p-3">موضوع</th><th scope="col" className="p-3">تعداد محصول</th></tr></thead><tbody>{report.categories.map(row => <tr key={row.key} className="border-b border-slate-200"><th scope="row" className="p-3 font-medium">{row.label}</th><td className="p-3">{format.format(row.count)}</td></tr>)}</tbody></table>
        </section>
        <section className="mt-10" aria-labelledby="report-months">
          <h2 id="report-months" className="text-xl font-black">توزیع تاریخ انتشار در سه ماه کامل اخیر</h2>
          <p className="mt-3 leading-8 text-slate-600">این جدول تاریخ انتشار رکوردهایی را نشان می‌دهد که اکنون عمومی و واجد شرایط هستند؛ گزارش تاریخی همه انتشارها نیست. ماه‌ها میلادی و بر مبنای UTC هستند.</p>
          <table className="mt-4 w-full border-collapse text-right text-sm"><thead className="bg-slate-50"><tr><th scope="col" className="p-3">ماه (میلادی)</th><th scope="col" className="p-3">محصول</th><th scope="col" className="p-3">نیاز</th></tr></thead><tbody>{report.months.map(row => <tr key={row.month} className="border-b border-slate-200"><th scope="row" className="p-3 font-medium"><bdi>{row.month}</bdi></th><td className="p-3">{format.format(row.products)}</td><td className="p-3">{format.format(row.needs)}</td></tr>)}</tbody></table>
          <p className="mt-3 text-sm text-slate-600">بدون تاریخ انتشار ثبت‌شده: {format.format(report.productsWithoutPublicationDate)} محصول و {format.format(report.needsWithoutPublicationDate)} نیاز. این موارد فقط در مجموع فعلی شمرده می‌شوند.</p>
        </section>
        <section className="mt-10 rounded-2xl border border-slate-200 p-5" aria-labelledby="report-method">
          <h2 id="report-method" className="text-xl font-black">روش محاسبه و محدودیت‌ها</h2>
          <ul className="mt-3 list-disc space-y-2 pr-5 leading-8 text-slate-700">
            <li>منبع: رکوردهای فعلاً عمومی دیتابیس رواج؛ محصولات دیجیتال دارای توضیح کافی و فاقد نشان نمونه آزمایشی یا منع ایندکس.</li>
            <li>نیازها باید از نوع نیاز واقعی و دارای وضعیت انتشار عمومی باشند؛ موارد خصوصی، حذف‌شده و نمونه‌های صریح آزمایشی حذف می‌شوند.</li>
            <li>هر اسلاگ یک بار شمارش می‌شود؛ موضوع‌های خارج از شش دسته شناخته‌شده در «سایر» قرار می‌گیرند.</li>
            <li>تغییر وضعیت انتشار یا دسته محصول می‌تواند اعداد گزارش بعدی را تغییر دهد. اعداد، سرشماری بازار یا آمار کاربران نیستند.</li>
            <li>برای استناد، عنوان گزارش، نشانی این صفحه، زمان استخراج و محدوده داده را ذکر کنید.</li>
          </ul>
        </section>
      </>}
      <nav aria-label="مسیرهای مرتبط" className="mt-8 flex flex-wrap gap-4 text-sm font-bold text-violet-700"><Link href="/products" className="underline">محصولات دیجیتال</Link><Link href="/needs" className="underline">نیازهای عمومی</Link><Link href="/guide/discover-iranian-digital-tools" className="underline">راهنمای انتخاب محصول</Link><Link href="/about" className="underline">درباره رواج</Link></nav>
    </main>
  );
}
