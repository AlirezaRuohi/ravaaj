import Link from "next/link";
import HamrahiListClient, { type Invitation } from "./HamrahiListClient";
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

export default async function HamrahiPage() {
  const initial = await getInitialHamrahi();

  return (
    <>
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
          <p className="text-sm font-black text-violet-700">کاربران اولیه و بازخورد واقعی</p>
          <h2 id="hamrahi-search-guide-title" className="mt-2 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">
            برای MVP و محصولت تستر، کاربر اولیه و همراه پیدا کن
          </h2>
          <p className="mt-4 max-w-4xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
            همراهی‌های رواج برای سازنده‌هایی است که محصولشان در مرحله ساخت، تست، پیش‌لانچ یا عرضه قرار دارد و به
            کاربران اولیه، تستر محصول، بازخورد واقعی یا همراه برای ادامه مسیر نیاز دارند. کاربران هم می‌توانند
            زودتر با محصولات در حال ساخت آشنا شوند و در شکل‌گیری آن‌ها نقش داشته باشند.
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
            <h2 className="text-xl font-black text-slate-950">پرسش‌های رایج درباره کاربران اولیه و تست محصول</h2>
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
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
