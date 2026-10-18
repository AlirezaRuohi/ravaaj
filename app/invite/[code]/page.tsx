import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Compass, Gift, Layers3, Sparkles } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { getReferralLink, normalizeInviteCode } from "@/lib/auth/referral-links";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ code: string }> };

async function inviteByCode(value: string) {
  const code = normalizeInviteCode(value);
  if (!/^[A-Z0-9-]{4,16}$/.test(code)) return null;
  const custom = await getReferralLink(code);
  if (custom) return custom.active ? custom : null;
  const native = await prisma.user.findUnique({ where: { referralCode: code }, select: { id: true } });
  if (!native) return null;
  return {
    code,
    title: "با دعوت یک دوست، رواج را کشف کن",
    description: "اینجا می‌توانی محصولات دیجیتال را کشف کنی، نیازهایت را مطرح کنی و با سازندگان آشنا شوی.",
    theme: "violet" as const,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const link = await inviteByCode((await params).code);
  return {
    title: link ? `${link.title} | رواج` : "دعوت‌نامه رواج",
    description: link?.description ?? "دعوت‌نامه اختصاصی عضویت در رواج",
    robots: { index: false, follow: false },
  };
}

export default async function InvitationLandingPage({ params }: Props) {
  const link = await inviteByCode((await params).code);
  if (!link) notFound();
  const themes = {
    violet: { tint: "bg-violet-50", soft: "bg-violet-100 text-violet-800", primary: "bg-violet-700 hover:bg-violet-800", glow: "bg-violet-200/40", border: "border-violet-100" },
    blue: { tint: "bg-sky-50", soft: "bg-sky-100 text-sky-800", primary: "bg-sky-700 hover:bg-sky-800", glow: "bg-sky-200/40", border: "border-sky-100" },
    orange: { tint: "bg-orange-50", soft: "bg-orange-100 text-orange-800", primary: "bg-orange-600 hover:bg-orange-700", glow: "bg-orange-200/40", border: "border-orange-100" },
  };
  const colors = themes[link.theme];
  return (
    <main dir="rtl" className={`relative flex min-h-[calc(100dvh-5rem)] items-center justify-center overflow-hidden ${colors.tint} px-4 py-12`}>
      <div className={`pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full ${colors.glow} blur-3xl`} />
      <section className={`relative w-full max-w-[620px] overflow-hidden rounded-[2rem] border ${colors.border} bg-white p-6 text-right shadow-[0_28px_90px_rgba(35,15,80,0.10)] sm:p-10`}>
        <div className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 text-lg font-black text-slate-900" aria-label="خانه رواج">
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${colors.soft}`}><Layers3 className="h-6 w-6" /></span>
            رواج
          </Link>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-black ${colors.soft}`}><Gift className="h-3.5 w-3.5" />دعوت‌نامه اختصاصی</span>
        </div>
        <div className="mt-9">
          <span className={`mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black ${colors.soft}`}><Sparkles className="h-4 w-4" />یک فرصت تازه برای آشنایی</span>
          <h1 className="text-2xl font-black leading-[1.8] text-slate-950 sm:text-4xl">{link.title}</h1>
          <p className="mt-4 whitespace-pre-line break-words text-sm font-medium leading-8 text-slate-600 sm:text-base">{link.description}</p>
        </div>
        <div className={`mt-8 rounded-2xl border ${colors.border} ${colors.tint} px-4 py-4`}>
          <div className="flex items-start gap-3">
            <Compass className="mt-1 h-5 w-5 shrink-0 text-slate-500" />
            <p className="text-xs font-medium leading-7 text-slate-600">در رواج می‌توانی محصولات و خدمات دیجیتال را بشناسی، ایده‌ها و نیازهایت را مطرح کنی و فرصت‌های همکاری پیدا کنی.</p>
          </div>
        </div>
        <Link
          href={`/?ref=${encodeURIComponent(link.code)}`}
          className={`mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-black text-white shadow-lg transition-all duration-200 hover:-translate-y-0.5 ${colors.primary}`}
        >
          پذیرفتن دعوت و ورود به رواج
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <p className="mt-5 text-center text-[11px] font-medium leading-6 text-slate-400">عضویت اختیاری است. فقط پس از ثبت‌نام معتبر، دعوت به حساب دعوت‌کننده نسبت داده می‌شود.</p>
      </section>
    </main>
  );
}
