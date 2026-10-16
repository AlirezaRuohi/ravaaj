import HamrahiListClient, { type Invitation } from "./HamrahiListClient";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { readPreviewPublicMirror } from "@/lib/data/preview-public-mirror";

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

    const snapshot = await readPreviewPublicMirror<{ items: Invitation[] }>("hamrahi");
    const mirror = (snapshot?.items ?? []).filter((item) =>
      !items.some((local) => local.slug === item.slug));
    const combined = [...items, ...mirror];
    return {
      items: combined,
      total: result.total + mirror.length,
      pages: Math.max(1, Math.ceil((result.total + mirror.length) / 8)),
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
      "در همراهی‌های رواج، سازنده می‌تواند برای ساخت یا عرضه محصول از مدل‌هایی مثل پیش‌دسترسی، پیش‌خرید، حمایت با هدیه یا حمایت بدون هدیه استفاده کند. هدف، جمع‌کردن حمایت واقعی برای محصول است، نه عرضه سهام یا وعده سود سرمایه‌گذاری.",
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
        aria-labelledby="hamrahi-crowdfunding-title"
        className="mx-auto w-full max-w-[1560px] px-3 pb-12 pt-4 sm:px-5 lg:px-8"
      >
        <div className="rounded-[2rem] border border-violet-100 bg-white p-5 shadow-[0_18px_60px_rgba(76,29,149,.06)] sm:p-7 lg:p-9">
          <p className="text-sm font-black text-violet-700">کرادفاندینگ و حمایت جمعی محصول</p>
          <h2 id="hamrahi-crowdfunding-title" className="mt-2 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">
            برای ساخت و عرضه محصول از جامعه حمایت بگیر
          </h2>
          <p className="mt-4 max-w-4xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
            همراهی‌های رواج به سازنده‌ها کمک می‌کند برای محصول در حال ساخت یا آماده عرضه، کمپین حمایت جمعی بسازند؛
            از پیش‌دسترسی و پیش‌خرید تا حمایت با هدیه یا حمایت بدون هدیه. این مدل برای سنجش تقاضا، جذب حامی،
            تأمین بخشی از هزینه ساخت یا عرضه و نزدیک‌شدن به کاربران واقعی محصول استفاده می‌شود.
          </p>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">کرادفاندینگ محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                برای تکمیل یا عرضه محصول از جامعه حمایت بگیر و هدف کمپین، مرحله محصول و نحوه استفاده از حمایت را شفاف کن.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">پیش‌خرید و پیش‌فروش محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                قبل از عرضه نهایی تقاضا را بسنج و به کاربران امکان بده محصول یا خدمت را برای زمان آماده‌شدن پیش‌خرید کنند.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">حمایت مالی جمعی از ساخت</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                با حمایت جمعی، پیش‌دسترسی یا هدیه می‌توان جامعه اولیه ساخت و بخشی از مسیر ساخت، تست یا عرضه را جلو برد.
              </p>
            </article>
          </div>

          <div className="mt-8 border-t border-violet-100 pt-7">
            <h2 className="text-xl font-black text-slate-950">پرسش‌های رایج درباره کرادفاندینگ محصول در رواج</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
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
