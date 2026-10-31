import InvitationBanner from "@/components/invitations/InvitationBanner";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpLeft, ExternalLink, Gift, ShieldCheck, Package } from "lucide-react";
import { getPublicPersonalInvitation } from "@/lib/invitations/personal";
import { getPublicSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "دعوت‌نامه اختصاصی | رواج",
  description: "یک دعوت شخصی برای آشنایی با رواج و معرفی محصول دیجیتال شما",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

export default async function PersonalInvitationPage({ params }: Props) {
  const { token } = await params;
  const invitation = await getPublicPersonalInvitation(token);
  if (!invitation) notFound();
  const siteUrl = getPublicSiteUrl();
  const siteHost = new URL(siteUrl).host;

  return (
    <main dir="rtl" className="relative isolate min-h-dvh overflow-hidden bg-[#fbfcff] text-slate-950">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_12%,rgba(237,233,254,.73),transparent_36%),radial-gradient(ellipse_at_12%_80%,rgba(250,204,21,.08),transparent_32%)]" />
      <header className="mx-auto flex min-h-20 w-full max-w-[1370px] items-center justify-between gap-3 px-4 py-4 sm:px-7 lg:px-10">
        <Link href="/" className="inline-flex items-center gap-3 rounded-2xl text-slate-950 outline-offset-4 focus-visible:outline-2 focus-visible:outline-violet-600" aria-label="خانه رواج">
          <span className="grid h-12 w-12 place-items-center overflow-hidden rounded-2xl bg-gradient-to-bl from-violet-500 to-violet-800 shadow-[0_12px_24px_rgba(109,40,217,.18)]">
            <Image src="/icons/ravaj.svg" alt="" width={33} height={33} className="h-9 w-9 object-contain" />
          </span>
          <span className="flex flex-col">
            <strong className="text-xl font-black tracking-tight">رواج</strong>
            <span className="text-[10px] font-bold text-slate-500 sm:text-xs">کشف، معرفی و رشد محصولات دیجیتال</span>
          </span>
        </Link>
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-violet-800 transition-colors hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-600 sm:text-sm">
          <ArrowUpLeft className="h-4 w-4" /> بازدید از رواج
        </Link>
      </header>

      <section className="mx-auto grid w-full max-w-[1370px] items-center gap-8 px-4 pb-12 pt-6 sm:px-7 md:gap-10 lg:min-h-[calc(100dvh-168px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-10 lg:pb-14 lg:pt-3">
        <div className="relative z-10 w-full min-w-0 text-right">
          <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-amber-200 bg-gradient-to-l from-amber-50 to-[#fff5ce] px-4 py-2 text-xs font-black text-amber-900 shadow-[0_10px_26px_rgba(245,158,11,.09)] sm:text-sm">
            <Gift className="h-4 w-4 text-amber-700" />
            یک دعوت ویژه، برای یک شروع تازه

          </span>

          <p className="mt-7 max-w-full break-words text-lg font-black leading-9 text-violet-700 sm:mt-9 sm:text-xl">{invitation.recipientName} عزیز،</p>
          <h1 className="mt-3 max-w-[690px] text-[clamp(2rem,4vw,3.75rem)] font-black leading-[1.45] tracking-[-0.025em] text-[#10142c]">
            ما به آنچه ساخته‌اید <span className="text-violet-700">توجه کرده‌ایم.</span>
          </h1>
          <p className="mt-5 max-w-[620px] text-sm font-medium leading-[2.35] text-slate-600 sm:text-base">
            در میان محصولات دیجیتال و ایده‌های ارزشمند، تلاش و خلاقیت شما توجه ما را جلب کرده است. دوست داریم شما را به رواج دعوت کنیم؛ جایی برای معرفی محصولات دیجیتال، دریافت بازخورد و ارتباط با افرادی که برای ایده‌های نو ارزش قائل‌اند.
          </p>

          <a
            href={invitation.productUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            aria-label={`مشاهده صفحه محصول ${invitation.productName}`}
            className="group mt-7 block max-w-[600px] rounded-[1.35rem] border border-violet-100 bg-white/90 p-3.5 text-inherit no-underline shadow-[0_16px_48px_rgba(75,32,145,.055)] transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_20px_52px_rgba(75,32,145,.10)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 sm:p-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 transition-colors group-hover:bg-violet-200">
                <Package className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black text-violet-600 sm:text-xs">محصولی که توجه ما را جلب کرده</p>
                <p className="mt-1 break-words text-base font-black text-[#17142f] sm:text-lg">{invitation.productName}</p>
              </div>
              <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-100 text-violet-700 transition-colors group-hover:bg-violet-50">
                <ExternalLink className="h-5 w-5" />
              </span>
            </div>
          </a>

          <div className="mt-6 flex max-w-[600px] flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/me?view=product-submit" className="inline-flex min-h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white shadow-[0_15px_35px_rgba(109,40,217,.20)] transition-all hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-[0_20px_45px_rgba(109,40,217,.26)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 sm:min-w-[235px]">
              آشنایی و ورود به رواج <ArrowLeft className="h-4 w-4" />
            </Link>
            <a href={invitation.productUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-5 py-3 text-sm font-black text-violet-700 transition-colors hover:border-violet-400 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">
              مشاهده محصول شما <ArrowUpLeft className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-6 flex max-w-[620px] items-start gap-2 text-[11px] font-medium leading-7 text-slate-500">
            <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-violet-400" />
            این پیام، دعوتی شخصی برای آشنایی با رواج است و به‌معنای تأیید یا انتشار خودکار محصول نیست.
          </p>
        </div>

        <div className="relative mx-auto flex w-full max-w-[650px] items-center justify-center lg:max-w-none">
          <div aria-hidden className="pointer-events-none absolute inset-[12%_10%] -z-10 rounded-full bg-violet-200/45 blur-[80px]" />
          <InvitationBanner priority className="h-auto w-full drop-shadow-[0_22px_32px_rgba(84,36,152,.10)]" />
        </div>
      </section>
      <footer className="mx-auto flex max-w-[1370px] flex-wrap items-center justify-between gap-3 border-t border-violet-100 px-4 py-5 text-[11px] font-medium text-slate-500 sm:px-7 lg:px-10">
        <span>با احترام، تیم رواج</span>
        <a href={siteUrl} className="font-black text-violet-700 hover:text-violet-900" rel="noopener noreferrer">{siteHost}</a>
      </footer>
    </main>
  );
}
