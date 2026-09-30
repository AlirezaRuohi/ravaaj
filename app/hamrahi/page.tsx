import Link from "next/link";
import HamrahiListClient, { type Invitation } from "./HamrahiListClient";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { dbListHamrahiPage } from "@/lib/data/campaigns";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function getInitialHamrahi(): Promise<{
  items: Invitation[];
  total: number;
  pages: number;
}> {
  try {
    const result = await dbListHamrahiPage({
      page: 1,
      limit: 8,
      sort: "suggested",
    });
    const allowedBadges = new Set([
      "همراهی فعال",
      "نزدیک هدف",
      "تازه",
      "زمان رو به پایان",
      "دارای دمو",
      "سازنده تاییدشده",
    ]);
    const items: Invitation[] = result.items.map((item) => ({
      ...item,
      badges: item.badges
        .map((badge) => (badge === "دعوت فعال" ? "همراهی فعال" : badge))
        .filter((badge) => allowedBadges.has(badge)) as Invitation["badges"],
    }));

    return {
      items,
      total: result.total,
      pages: result.pages,
    };
  } catch (error) {
    console.error("[hamrahi:page] initial server render failed", error);
    return { items: [], total: 0, pages: 1 };
  }
}

const crowdfundingFaq = [
  {
    question: "کرادفاندینگ محصول در رواج یعنی چه؟",
    answer:
      "در همراهی‌های رواج، سازنده می‌تواند برای ساخت یا عرضه محصول از مدل‌هایی مثل پیش‌دسترسی، پیش‌خرید، حمایت با هدیه یا حمایت بدون هدیه استفاده کند. هدف، جمع‌کردن حمایت واقعی از جامعه محصول است، نه عرضه سهام یا وعده سود سرمایه‌گذاری.",
  },
  {
    question: "آیا همراهی رواج سرمایه‌گذاری جمعی با سود یا سهام است؟",
    answer:
      "خیر. همراهی رواج برای حمایت از ساخت و عرضه محصول، پیش‌خرید، پیش‌دسترسی و دریافت بازخورد طراحی شده و به معنی عرضه سهام، اوراق یا وعده بازده سرمایه‌گذاری نیست.",
  },
  {
    question: "برای کرادفاندینگ یک محصول دیجیتال چه مدل‌هایی وجود دارد؟",
    answer:
      "بسته به همراهی می‌توان از پیش‌خرید محصول، دسترسی زودهنگام، حمایت با هدیه یا حمایت بدون هدیه استفاده کرد. سازنده باید هدف، مرحله محصول، نحوه استفاده از حمایت و شرایط تحویل را شفاف توضیح دهد.",
  },
];

export default async function HamrahiPage() {
  const initial = await getInitialHamrahi();
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://rawag.ir/hamrahi#crowdfunding-faq",
    mainEntity: crowdfundingFaq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      <HamrahiListClient
        initialItems={initial.items}
        initialTotal={initial.total}
        initialPages={initial.pages}
      />

      <section
        aria-labelledby="hamrahi-search-guide-title"
        className="mx-auto w-full max-w-[1560px] px-3 pb-12 pt-4 sm:px-5 lg:px-8"
      >
        <div className="rounded-[2rem] border border-violet-100 bg-white p-5 shadow-[0_18px_60px_rgba(76,29,149,.06)] sm:p-7 lg:p-9">
          <p className="text-sm font-black text-violet-700">کاربران اولیه، بازخورد و حمایت جمعی</p>
          <h2 id="hamrahi-search-guide-title" className="mt-2 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">
            برای محصولت کاربر اولیه، تستر و حمایت جمعی پیدا کن
          </h2>
          <p className="mt-4 max-w-4xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
            همراهی‌های رواج برای سازنده‌هایی است که محصولشان در مرحله ساخت، تست، پیش‌لانچ یا عرضه قرار دارد و به
            کاربران اولیه، تستر محصول، بازخورد واقعی یا حمایت جمعی نیاز دارند. سازنده می‌تواند با مدل‌هایی مثل
            پیش‌دسترسی، پیش‌خرید، حمایت با هدیه یا حمایت بدون هدیه کمپین همراهی بسازد و کاربران هم می‌توانند
            زودتر با محصول در حال ساخت آشنا شوند و در شکل‌گیری یا عرضه آن نقش داشته باشند.
          </p>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">پیدا کردن کاربران اولیه</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                محصول را جلوی افرادی بگذار که مسئله را واقعاً تجربه می‌کنند و می‌توانند اولین استفاده و واکنش واقعی را بسازند.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">تست MVP و محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                برای نسخه اولیه یا بتا تستر پیدا کن و قبل از رشد بیشتر، اصطکاک‌ها و ابهام‌های تجربه کاربر را ببین.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">بازخورد واقعی قبل از رشد</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                از کاربران اولیه درباره مسئله، ارزش محصول و تجربه استفاده سیگنال بگیر تا تصمیم بعدی فقط بر اساس حدس نباشد.
              </p>
            </article>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl border border-amber-100 bg-amber-50/60 p-5">
              <h3 className="font-black text-slate-900">کرادفاندینگ محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                برای ساخت یا عرضه محصول از جامعه حمایت بگیر؛ با مدل‌های پیش‌خرید، پیش‌دسترسی، حمایت با هدیه یا حمایت آزاد.
              </p>
            </article>
            <article className="rounded-2xl border border-amber-100 bg-amber-50/60 p-5">
              <h3 className="font-black text-slate-900">پیش‌خرید و پیش‌فروش محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                تقاضا را قبل از عرضه بسنج و به حامی‌ها امکان بده محصول یا خدمت را برای زمان آماده‌شدن پیش‌خرید کنند.
              </p>
            </article>
            <article className="rounded-2xl border border-amber-100 bg-amber-50/60 p-5">
              <h3 className="font-black text-slate-900">حمایت از ساخت محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                هدف مالی یا حمایتی کمپین را شفاف کن و نشان بده حمایت کاربران چطور به تکمیل، تست یا عرضه محصول کمک می‌کند.
              </p>
            </article>
          </div>

          <div className="mt-7 flex flex-wrap gap-3 text-sm font-black">
            <Link href="/creator/campaigns/new" className="rounded-xl bg-violet-700 px-4 py-3 text-white">
              ساخت همراهی
            </Link>
            <Link href="/launch" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700">
              راهنمای لانچ و کاربران اولیه
            </Link>
            <Link href="/blog/find-first-100-users" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700">
              اولین ۱۰۰ کاربر
            </Link>
            <Link href="/blog/get-useful-user-feedback" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700">
              گرفتن بازخورد مفید
            </Link>
          </div>

          <div className="mt-8 border-t border-violet-100 pt-7">
            <h2 className="text-xl font-black text-slate-950">پرسش‌های رایج درباره همراهی، کرادفاندینگ و کاربران اولیه</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <article>
                <h3 className="font-black">چطور برای MVP کاربر اولیه یا تستر پیدا کنیم؟</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  از کاربرانی شروع کن که مسئله هدف را جدی تجربه می‌کنند. یک همراهی روشن بساز، مرحله محصول و نوع
                  بازخورد موردنیاز را توضیح بده و از آن‌ها برای تست نسخه اولیه دعوت کن.
                </p>
              </article>
              <article>
                <h3 className="font-black">همراهی در رواج فقط حمایت مالی است؟</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  نه. همراهی می‌تواند برای تست محصول، دسترسی زودهنگام، بازخورد، جذب کاربران اولیه یا حمایت از ساخت
                  و عرضه محصول استفاده شود؛ بسته به چیزی که سازنده در همان همراهی تعریف می‌کند.
                </p>
              </article>
              {crowdfundingFaq.map((item) => (
                <article key={item.question}>
                  <h3 className="font-black">{item.question}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600">{item.answer}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
