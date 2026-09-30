import Link from "next/link";
import NeedsListClient, { type ApiNeed } from "./NeedsListClient";
import { dbListNeeds, deriveNeedSolutionStatuses } from "@/lib/data/needs";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

async function getInitialNeeds(): Promise<ApiNeed[]> {
  try {
    const rows = await dbListNeeds();
    const solutionStatuses = await deriveNeedSolutionStatuses(rows).catch(() => new Map());

    return rows.map((need) => {
      const metadata = asRecord(need.metadata);
      const solutionStatus = solutionStatuses.get(need.slug) ?? "بدون راه‌حل";
      const cover = text(metadata.coverImage) || text(metadata.cover) || text(metadata.image) || null;
      const summary = text(metadata.summary) || text(metadata.subtitle) || null;

      return {
        slug: need.slug,
        title: need.title,
        description: need.description,
        summary,
        category: need.category ?? null,
        cover,
        supportCount: need.wantsCount,
        readyCount: need.testersCount,
        collectedAmount: need.collectedAmount,
        rank: null,
        rankScore: 0,
        hasSolution: solutionStatus !== "بدون راه‌حل",
        hasRelatedProduct: solutionStatus === "محصول مرتبط دارد",
        solutionStatus,
        supported: false,
        loggedIn: false,
        reviewStatus: need.status,
        isOwner: false,
        visibility: "public",
        createdAt: need.createdAt.toISOString(),
      };
    });
  } catch (error) {
    console.error("[needs:page] initial server render failed", error);
    return [];
  }
}

export default async function NeedsPage() {
  const initialNeeds = await getInitialNeeds();

  return (
    <>
      <NeedsListClient initialNeeds={initialNeeds} />
      <section
        aria-labelledby="needs-search-guide-title"
        className="mx-auto w-full max-w-[1560px] px-3 pb-12 pt-4 sm:px-5 lg:px-8"
      >
        <div className="rounded-[2rem] border border-violet-100 bg-white p-5 shadow-[0_18px_60px_rgba(76,29,149,.06)] sm:p-7 lg:p-9">
          <p className="text-sm font-black text-violet-700">از نیاز واقعی تا ایده قابل ساخت</p>
          <h2 id="needs-search-guide-title" className="mt-2 text-2xl font-black leading-tight text-slate-950 sm:text-3xl">
            چه محصولی بسازیم؟ از نیاز واقعی بازار شروع کن
          </h2>
          <p className="mt-4 max-w-4xl text-sm font-medium leading-8 text-slate-600 sm:text-base">
            «کاش یکی می‌ساخت» جایی برای پیدا کردن مسئله‌ها و نیازهای واقعی کاربران است؛ اگر دنبال ایده برای ساخت محصول،
            اپلیکیشن یا سرویس هستی، اینجا می‌توانی ببینی مردم چه مشکلی دارند، کدام نیاز بیشتر حمایت گرفته و برای چه
            مسئله‌ای هنوز راه‌حل خوبی وجود ندارد.
          </p>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">ایده برای ساخت محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                به‌جای حدس‌زدن، از مسئله‌هایی شروع کن که کاربران واقعاً ثبت و حمایت کرده‌اند.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">اعتبارسنجی نیاز بازار</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                قبل از MVP ببین مسئله چقدر تکرار می‌شود، چه کسانی آن را دارند و آیا حاضرند برای حلش همراه شوند.
              </p>
            </article>
            <article className="rounded-2xl bg-violet-50/70 p-5">
              <h3 className="font-black text-slate-900">درخواست ساخت محصول</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">
                اگر راه‌حل مناسبی پیدا نکردی، نیازت را ثبت کن تا کاربران دیگر حمایت کنند و سازنده‌ها آن را ببینند.
              </p>
            </article>
          </div>

          <div className="mt-7 flex flex-wrap gap-3 text-sm font-black">
            <Link href="/needs/submit" className="rounded-xl bg-violet-700 px-4 py-3 text-white">
              ثبت نیاز واقعی
            </Link>
            <Link href="/launch" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700">
              اعتبارسنجی ایده و MVP
            </Link>
            <Link href="/blog/validate-problem-before-mvp" className="rounded-xl border border-violet-200 bg-white px-4 py-3 text-violet-700">
              راهنمای اعتبارسنجی مسئله
            </Link>
          </div>

          <div className="mt-8 border-t border-violet-100 pt-7">
            <h2 className="text-xl font-black text-slate-950">پرسش‌های رایج درباره نیاز واقعی بازار</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <article>
                <h3 className="font-black">از کجا بفهمیم چه محصولی ارزش ساختن دارد؟</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  از مسئله‌ای شروع کن که واقعی و تکرارشونده باشد، گروه مشخصی آن را تجربه کنند و نشانه‌ای از حمایت،
                  تقاضا یا آمادگی برای تست راه‌حل وجود داشته باشد.
                </p>
              </article>
              <article>
                <h3 className="font-black">«کاش یکی می‌ساخت» چه کمکی به سازنده‌ها می‌کند؟</h3>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  نیازهای ثبت‌شده به سازنده کمک می‌کنند ایده‌های محصول را از دل تقاضای واقعی پیدا کند و قبل از ساخت
                  کامل، مسئله و مخاطب را بهتر اعتبارسنجی کند.
                </p>
              </article>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
