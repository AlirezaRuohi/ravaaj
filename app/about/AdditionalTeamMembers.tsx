import { BrainCircuit, Code2, Handshake, MessageCircle, Sparkles } from "lucide-react";
import TeamPortrait from "./TeamPortrait";
import styles from "./about.module.css";

export default function AdditionalTeamMembers() {
  return (
    <>
      <article
        data-about-reveal
        className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} group h-full rounded-[30px] p-4 sm:p-5`}
      >
        <div className={`${styles.memberCardInner} relative z-10 h-full`}>
          <div className={`${styles.memberPhotoSlot} ${styles.memberPhotoViolet}`}>
            <TeamPortrait
              name="یونا صباغیان"
              initials="ی ص"
              imageSrc="/images/about/team/youna-sabbaghian.webp"
              tone="violet"
            />
          </div>
          <div dir="rtl" className={`${styles.memberContent} px-1 pb-1 pt-5 sm:px-2 sm:pt-6`}>
            <h3 className="text-xl font-black text-slate-950 sm:text-2xl">یونا صباغیان</h3>
            <p className="mt-1 text-xs font-black text-violet-700 sm:text-sm">مهندس هوش مصنوعی</p>
            <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
              برای من هوش مصنوعی وقتی ارزش دارد که از یک ایده جذاب فراتر برود و واقعاً کاری از دوش آدم‌ها بردارد. در رواج روی پیدا کردن کاربردهای مفید آن و تبدیلشان به تجربه‌هایی ساده و قابل استفاده تمرکز دارم.
            </p>
            <div className="mb-8 mt-5 flex flex-wrap gap-2 sm:mb-9">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100">
                <BrainCircuit className="h-3.5 w-3.5" aria-hidden="true" />
                هوش مصنوعی
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 ring-1 ring-emerald-100">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                راهکارهای هوشمند
              </span>
            </div>
            <div className={`${styles.memberLinks} border-t border-violet-100/80 pt-5`}>
              <p className="mb-3 text-[11px] font-black text-slate-400">لینک‌های شخصی</p>
              <div className="grid grid-cols-1 gap-2.5">
                <a
                  href="https://github.com/youna-sbg"
                  target="_blank"
                  rel="noreferrer noopener"
                  aria-label="گیت‌هاب یونا صباغیان"
                  className={`${styles.socialLink} inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-100 bg-white/95 px-3.5 text-xs font-black text-slate-600 no-underline shadow-sm`}
                >
                  <Code2 className="h-4 w-4 text-violet-600" aria-hidden="true" />
                  <span>GitHub</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </article>

      <article
        data-about-reveal
        className={`${styles.reveal} ${styles.glassCard} ${styles.teamCard} group h-full rounded-[30px] p-4 sm:p-5`}
      >
        <div className={`${styles.memberCardInner} relative z-10 h-full`}>
          <div dir="rtl" className={`${styles.memberContent} min-h-[350px] rounded-[24px] bg-gradient-to-bl from-sky-50/70 via-white to-white px-4 pb-4 pt-5 sm:min-h-[390px] sm:px-5 sm:pt-6`}>
            <div className="mb-6 flex items-center justify-between gap-3">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-100/80 text-sky-700 ring-1 ring-sky-200/60 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-md">
                <Handshake className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="inline-flex items-center rounded-full border border-sky-100 bg-white px-3 py-1.5 text-[11px] font-black text-sky-700">
                ارتباط و رشد
              </span>
            </div>
            <h3 className="text-xl font-black text-slate-950 sm:text-2xl">امیر احمدی</h3>
            <p className="mt-1 text-xs font-black text-sky-700 sm:text-sm">مشاور و مدیر فروش</p>
            <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
              به نظرم فروش خوب از شنیدن شروع می‌شود، نه پیشنهاد دادن عجولانه. در رواج سعی می‌کنم نیاز هر فرد یا کسب‌وکار را درست بفهمم، انتخاب را برایش روشن‌تر کنم و از مشاوره تا هماهنگی فروش، ارتباطی شفاف و قابل اعتماد بسازم.
            </p>
            <div className="mb-8 mt-5 flex flex-wrap gap-2 sm:mb-9">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 text-xs font-black text-sky-700 ring-1 ring-sky-100">
                <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
                مشاوره فروش
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ارتباط با مشتری
              </span>
            </div>
            <div className="mt-auto border-t border-slate-200/80 pt-5">
              <p className="text-xs font-black text-slate-400">نگاه ما به فروش</p>
              <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">
                شنیدن نیازها، مشاوره شفاف و کمک به یک انتخاب درست.
              </p>
            </div>
          </div>
        </div>
      </article>
    </>
  );
}
