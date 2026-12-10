import type { Metadata } from "next";
import { publicListingIndexMetadata } from "@/lib/seo/indexing-policy";
import { Suspense } from "react";
import { RouteLoading } from "@/components/navigation/RouteLoading";
import HamrahiListClient, { type Invitation } from "./HamrahiListClient";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { pageTitle, pageDescription } from "./seo";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();
const PAGE_URL = `${SITE_URL}/hamrahi`;

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  return publicListingIndexMetadata("/hamrahi", await searchParams);
}

async function getInitialHamrahi(): Promise<{
  items: Invitation[];
  total: number;
  pages: number;
  loaded: boolean;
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
      loaded: true,
      items,
      total: result.total,
      pages: result.pages,
    };
  } catch (error) {
    console.error("[hamrahi:page] initial server render failed", error);
    return { items: [], total: 0, pages: 1, loaded: false };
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

async function HamrahiPageContent() {
  const initial = await getInitialHamrahi();
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["WebPage", "CollectionPage"],
        "@id": `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: pageTitle,
        description: pageDescription,
        inLanguage: "fa-IR",
        isPartOf: { "@id": `${SITE_URL}#website` },
        about: { "@id": `${SITE_URL}#organization` },
        mainEntity: { "@id": `${PAGE_URL}#item-list` },
        keywords: ["کرادفاندینگ محصول", "کرادفاندینگ استارتاپ", "crowdfunding", "تامین مالی جمعی محصول", "حمایت مالی جمعی", "حمایت جمعی از محصول", "حمایت از ساخت محصول", "پیش‌خرید محصول", "پیش‌فروش محصول", "پیش‌دسترسی محصول", "حمایت با هدیه", "کمپین حمایت مالی", "کاربران اولیه", "بازخورد واقعی", "رشد محصول", "پیش‌لانچ", "تست محصول"],
      },
      {
        "@type": "ItemList",
        "@id": `${PAGE_URL}#item-list`,
        name: "همراهی‌های رواج",
        numberOfItems: initial.total,
        itemListElement: initial.items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${PAGE_URL}/${item.slug}`,
          name: item.title,
          description: item.description,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "همراهی‌ها", item: PAGE_URL },
        ],
      },
    ],
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${SITE_URL}/hamrahi#crowdfunding-faq`,
    mainEntity: crowdfundingFaq.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      <HamrahiListClient
        initialItems={initial.items}
        initialTotal={initial.total}
        initialDataLoaded={initial.loaded}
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

export default function HamrahiPage() {
  return (
    <Suspense fallback={<RouteLoading kind="campaigns" label="در حال بارگذاری همراهی‌ها…" routeBoundary />}>
      <HamrahiPageContent />
    </Suspense>
  );
}
