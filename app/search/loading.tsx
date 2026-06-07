function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[999px] bg-[linear-gradient(110deg,rgba(124,58,237,0.08),rgba(255,255,255,0.96),rgba(245,158,11,0.10))] ${className}`}
      style={{ backgroundSize: "220% 100%" }}
    />
  );
}

function LoadingMessage({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center gap-3 pt-2 text-violet-700/90">
      <div className="h-5 w-5 animate-spin rounded-full border-[3px] border-violet-300 border-t-violet-600 sm:h-6 sm:w-6" />
      <span className="text-[15px] font-extrabold leading-7 sm:text-lg lg:text-xl">{text}</span>
    </div>
  );
}

function StatPillSkeleton() {
  return (
    <div className="rounded-2xl border border-violet-100/80 bg-white/82 px-3 py-3 shadow-[0_10px_26px_rgba(88,28,135,0.05)] sm:px-4">
      <Skeleton className="mx-auto h-4 w-12" />
      <Skeleton className="mx-auto mt-2 h-3 w-14" />
    </div>
  );
}

function SearchHeroIllustration() {
  return (
    <div className="relative flex h-[180px] items-center justify-center rounded-[1.8rem] bg-[radial-gradient(circle_at_30%_30%,rgba(124,58,237,0.10),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.94),rgba(250,245,255,0.92))] sm:h-[220px] lg:h-[240px] xl:h-[270px]">
      <div className="absolute right-5 top-6 h-5 w-5 rounded-full bg-violet-300/85 sm:right-8 sm:top-8 sm:h-7 sm:w-7" />
      <div className="absolute left-6 bottom-8 h-11 w-11 rounded-2xl bg-amber-300/85 shadow-[0_14px_32px_rgba(245,158,11,0.18)] sm:left-12 sm:bottom-12 sm:h-14 sm:w-14" />
      <div className="absolute left-8 top-6 rounded-2xl bg-violet-100/85 px-3 py-2 shadow-[0_12px_26px_rgba(124,58,237,0.08)] sm:left-16 sm:top-10 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-violet-400/80 sm:h-2.5 sm:w-2.5" />
          <div className="h-2 w-2 rounded-full bg-violet-400/80 sm:h-2.5 sm:w-2.5" />
          <div className="h-2 w-2 rounded-full bg-violet-400/80 sm:h-2.5 sm:w-2.5" />
        </div>
      </div>
      <div className="relative h-28 w-28 rounded-full border-[14px] border-violet-400/85 bg-white/55 shadow-[0_18px_44px_rgba(124,58,237,0.12)] sm:h-36 sm:w-36 sm:border-[16px] lg:h-40 lg:w-40 lg:border-[18px] xl:h-48 xl:w-48" />
      <div className="absolute bottom-[38px] right-[45%] h-16 w-6 rotate-[40deg] rounded-full bg-violet-600 shadow-[0_18px_40px_rgba(124,58,237,0.20)] sm:bottom-[48px] sm:h-20 sm:w-7 lg:h-24 xl:h-28" />
      <div className="absolute bottom-12 right-[28%] h-3 w-3 rounded-full bg-violet-500/90 sm:h-3.5 sm:w-3.5" />
    </div>
  );
}

function CompactFilterSkeletons() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:hidden">
      <div className="rounded-[1.4rem] border border-violet-100/70 bg-white/88 p-4 shadow-[0_12px_32px_rgba(88,28,135,0.04)]">
        <Skeleton className="h-5 w-24" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
      <div className="rounded-[1.4rem] border border-violet-100/70 bg-white/88 p-4 shadow-[0_12px_32px_rgba(88,28,135,0.04)]">
        <Skeleton className="h-5 w-20" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function SidebarSectionSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-[1.8rem] border border-violet-100/70 bg-white/88 p-5 shadow-[0_14px_35px_rgba(88,28,135,0.04)]">
      <Skeleton className="h-6 w-28" />
      <div className="mt-5 space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center justify-between gap-3">
            <Skeleton className="h-5 w-5 rounded-full" />
            <Skeleton className="h-4 flex-1" />
          </div>
        ))}
      </div>
    </div>
  );
}

function FeaturedCardSkeleton() {
  return (
    <article className="rounded-[2rem] border border-amber-300/80 bg-white/90 p-3 shadow-[0_18px_55px_rgba(88,28,135,0.06)] backdrop-blur-sm sm:p-4">
      <div className="overflow-hidden rounded-[1.7rem] bg-gradient-to-l from-violet-700 via-violet-600 to-violet-500 p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[170px_minmax(0,1fr)_300px] lg:items-center xl:grid-cols-[190px_minmax(0,1fr)_340px]">
          <div className="order-1 flex justify-center lg:justify-start">
            <div className="flex h-28 w-28 items-center justify-center rounded-[1.6rem] bg-white/88 shadow-[0_12px_30px_rgba(255,255,255,0.12)] sm:h-32 sm:w-32 lg:h-36 lg:w-36 xl:h-40 xl:w-40">
              <div className="h-11 w-11 rounded-[1rem] bg-violet-200/80 sm:h-12 sm:w-12 lg:h-14 lg:w-14" />
            </div>
          </div>

          <div className="order-2 text-right">
            <div className="flex flex-wrap justify-end gap-2">
              <Skeleton className="h-7 w-20 bg-white/30 sm:h-8 sm:w-24" />
              <Skeleton className="h-7 w-16 bg-white/30 sm:h-8 sm:w-20" />
            </div>
            <Skeleton className="mr-auto mt-4 h-8 w-36 bg-white/35 sm:h-10 sm:w-44" />
            <Skeleton className="mr-auto mt-4 h-4 w-full max-w-lg bg-white/24 sm:h-5" />
            <Skeleton className="mr-auto mt-2 h-4 w-4/5 max-w-md bg-white/20 sm:h-5" />
          </div>

          <div className="order-3">
            <div className="relative rounded-[1.6rem] bg-white/12 p-4 sm:p-5">
              <div className="absolute right-4 top-4 flex items-center gap-2 sm:gap-3">
                <div className="h-4 w-4 rounded-full bg-white/30 sm:h-5 sm:w-5" />
                <div className="h-4 w-4 rounded-full bg-white/30 sm:h-5 sm:w-5" />
                <div className="h-4 w-4 rounded-full bg-amber-300/90 sm:h-5 sm:w-5" />
              </div>
              <div className="mt-8 space-y-3 sm:mt-10 sm:space-y-4">
                <div className="mr-auto h-4 w-32 rounded-full bg-white/25 sm:w-40" />
                <div className="mr-auto h-4 w-24 rounded-full bg-white/20 sm:w-28" />
                <div className="mr-auto h-4 w-36 rounded-full bg-white/18 sm:w-44" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[220px_repeat(3,minmax(0,1fr))] xl:items-center">
        <Skeleton className="h-12 w-full rounded-[1.1rem] sm:h-14" />
        <div className="grid grid-cols-3 gap-2 sm:col-span-2 xl:col-span-3">
          <StatPillSkeleton />
          <StatPillSkeleton />
          <StatPillSkeleton />
        </div>
      </div>
    </article>
  );
}

function ResultCardSkeleton() {
  return (
    <article className="rounded-[1.9rem] border border-violet-100/70 bg-white/88 p-3 shadow-[0_16px_40px_rgba(88,28,135,0.05)] backdrop-blur-sm sm:p-4">
      <div className="rounded-[1.5rem] border border-violet-100/60 bg-white/78 p-3">
        <Skeleton className="h-32 w-full rounded-[1.25rem] sm:h-36" />
        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 text-right">
            <Skeleton className="mr-auto h-5 w-2/3" />
            <Skeleton className="mr-auto mt-3 h-4 w-full" />
            <Skeleton className="mr-auto mt-2 h-4 w-4/5" />
          </div>
          <Skeleton className="h-9 w-9 rounded-2xl sm:h-10 sm:w-10" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <StatPillSkeleton />
          <StatPillSkeleton />
          <StatPillSkeleton />
        </div>
        <Skeleton className="mt-4 h-11 w-full rounded-[1.1rem] sm:h-12" />
      </div>
    </article>
  );
}

export default function SearchLoading() {
  return (
    <main
      dir="rtl"
      aria-label="در حال بارگذاری صفحه جست‌وجو"
      className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.10),transparent_30%),radial-gradient(circle_at_top_left,rgba(251,191,36,0.10),transparent_22%),linear-gradient(180deg,#fcfbff_0%,#faf7ff_40%,#ffffff_100%)] px-3 pb-14 pt-4 sm:px-5 sm:pt-6 lg:px-6"
    >
      <div className="mx-auto max-w-[1680px]">
        <div className="hidden items-center justify-between gap-4 pb-6 xl:flex">
          <div className="flex items-center gap-3">
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <Skeleton className="h-12 w-36 rounded-2xl" />
          </div>
          <div className="flex items-center gap-3 rounded-full border border-violet-100/70 bg-white/85 px-4 py-3 shadow-[0_16px_45px_rgba(88,28,135,0.05)]">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-14" />
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <Skeleton className="mr-auto h-5 w-16" />
              <Skeleton className="mr-auto mt-2 h-3 w-24" />
            </div>
            <Skeleton className="h-14 w-14 rounded-2xl" />
          </div>
        </div>

        <section className="rounded-[2rem] border border-violet-100/70 bg-white/80 p-3 shadow-[0_24px_70px_rgba(88,28,135,0.06)] backdrop-blur-xl sm:p-5 lg:p-6 xl:p-7">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-center xl:[direction:ltr]">
            <div className="order-2 xl:order-1 xl:[direction:rtl]">
              <div className="space-y-4 text-right">
                <div className="space-y-3">
                  <Skeleton className="mr-auto h-8 w-[220px] max-w-full sm:h-10 sm:w-[320px] lg:h-11 lg:w-[380px] xl:w-[420px]" />
                  <Skeleton className="mr-auto h-4 w-[160px] max-w-[80%] sm:h-5 sm:w-[220px] lg:w-[250px]" />
                </div>

                <div className="rounded-[1.6rem] border border-violet-100/80 bg-white/88 p-2 shadow-[0_16px_45px_rgba(88,28,135,0.05)] sm:rounded-[1.9rem]">
                  <div className="flex h-14 items-center justify-between gap-3 rounded-[1.3rem] px-3 sm:h-16 sm:px-4">
                    <Skeleton className="h-9 w-9 rounded-full sm:h-10 sm:w-10" />
                    <Skeleton className="h-4 flex-1 sm:h-5" />
                    <Skeleton className="h-9 w-9 rounded-full sm:h-10 sm:w-10" />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 sm:gap-3">
                  <Skeleton className="h-10 w-24 rounded-[1rem] sm:h-11 sm:w-28 sm:rounded-[1.2rem]" />
                  <Skeleton className="h-10 w-20 rounded-[1rem] sm:h-11 sm:w-24 sm:rounded-[1.2rem]" />
                  <Skeleton className="h-10 w-24 rounded-[1rem] sm:h-11 sm:w-28 sm:rounded-[1.2rem]" />
                  <Skeleton className="h-10 w-28 rounded-[1rem] sm:h-11 sm:w-32 sm:rounded-[1.2rem]" />
                  <Skeleton className="h-10 w-20 rounded-[1rem] sm:h-11 sm:w-24 sm:rounded-[1.2rem]" />
                </div>

                <LoadingMessage text="در حال آماده‌سازی نتیجه‌ها برای شما..." />
              </div>
            </div>

            <div className="order-1 xl:order-2">
              <SearchHeroIllustration />
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-[1.7rem] border border-violet-100/70 bg-white/84 px-4 py-4 shadow-[0_16px_45px_rgba(88,28,135,0.05)] sm:mt-5 sm:rounded-[1.9rem] sm:px-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center justify-end gap-3 text-right">
              <Skeleton className="h-5 w-28 sm:w-32" />
              <Skeleton className="h-7 w-px rounded-full" />
            </div>
            <div className="flex flex-wrap justify-end gap-2 sm:gap-3">
              <Skeleton className="h-9 w-24 rounded-full sm:h-10 sm:w-28" />
              <Skeleton className="h-9 w-20 rounded-full sm:h-10 sm:w-24" />
              <Skeleton className="h-9 w-16 rounded-full sm:h-10 sm:w-20" />
              <Skeleton className="h-9 w-20 rounded-full sm:h-10 sm:w-24" />
              <Skeleton className="h-9 w-24 rounded-full sm:h-10 sm:w-28" />
            </div>
          </div>
        </section>

        <div className="mt-5 lg:hidden">
          <CompactFilterSkeletons />
        </div>

        <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:[direction:ltr] xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="order-1 lg:order-1 lg:[direction:rtl]">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex items-center justify-end gap-3">
                <Skeleton className="h-10 w-32 rounded-[1rem] sm:h-11 sm:w-36" />
              </div>
              <div className="flex items-center justify-end gap-3">
                <Skeleton className="h-10 w-18 rounded-[1rem] sm:h-11 sm:w-20" />
                <Skeleton className="h-10 w-10 rounded-[1rem] sm:h-11 sm:w-11" />
                <Skeleton className="h-10 w-10 rounded-[1rem] sm:h-11 sm:w-11" />
              </div>
            </div>

            <FeaturedCardSkeleton />

            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-5">
              {Array.from({ length: 6 }).map((_, index) => (
                <ResultCardSkeleton key={index} />
              ))}
            </div>

            <div className="mt-5 rounded-[1.3rem] border border-violet-100/70 bg-white/86 p-4 text-center shadow-[0_16px_45px_rgba(88,28,135,0.05)] sm:rounded-[1.4rem]">
              <LoadingMessage text="در حال بارگذاری نتیجه‌ها..." />
            </div>
          </div>

          <aside className="order-2 hidden space-y-4 lg:block lg:[direction:rtl]">
            <SidebarSectionSkeleton rows={6} />
            <SidebarSectionSkeleton rows={5} />
            <SidebarSectionSkeleton rows={5} />
            <SidebarSectionSkeleton rows={4} />
          </aside>
        </section>
      </div>
    </main>
  );
}
