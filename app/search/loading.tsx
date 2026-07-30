export default function SearchLoading() {
  return (
    <main
      dir="rtl"
      aria-busy="true"
      aria-label="در حال بارگذاری نتایج جست‌وجو"
      className="min-h-[55vh] bg-slate-50/60 px-4 py-10 sm:px-6"
    >
      <div className="mx-auto w-full max-w-6xl animate-pulse" aria-hidden="true">
        <div className="mb-7 h-11 w-full max-w-xl rounded-2xl bg-slate-200/80" />
        <div className="mb-8 flex gap-3 overflow-hidden">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-10 w-28 shrink-0 rounded-full bg-slate-200/70" />
          ))}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-72 rounded-3xl border border-slate-100 bg-white shadow-sm">
              <div className="h-40 rounded-t-3xl bg-slate-200/70" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-2/3 rounded bg-slate-200/80" />
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-4/5 rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
