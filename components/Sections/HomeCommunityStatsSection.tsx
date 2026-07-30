import type { HomeSectionConfig } from "@/lib/data/homepage-cms";

export default function HomeCommunityStatsSection({
  stats,
  config,
}: {
  stats: Array<{ label: string; value: number }>;
  config?: HomeSectionConfig;
}) {
  if (config?.visible === false || !stats.length) return null;
  return (
    <section dir="rtl" className="bg-transparent px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-[1900px] rounded-[30px] border border-violet-100 bg-white p-6 shadow-[0_20px_60px_rgba(43,31,93,0.07)]">
        <div className="text-center">
          <h2 className="text-2xl font-black text-slate-950">
            {config?.title || "جامعه واقعی رواج"}
          </h2>
          <p className="mx-auto mt-2 max-w-3xl text-sm font-semibold leading-7 text-slate-500">
            {config?.description ||
              "این آمار از داده‌های واقعی پلتفرم خوانده می‌شود و جایگزین اعداد و نظرهای نمایشی شده است."}
          </p>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {stats.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl bg-violet-50/60 p-4 text-center"
            >
              <strong className="block text-2xl font-black text-violet-700">
                {item.value.toLocaleString("fa-IR")}
              </strong>
              <span className="mt-1 block text-xs font-bold text-slate-500">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
