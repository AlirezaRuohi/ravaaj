import { ReferralLinkDesigner } from "@/components/referrals/ReferralLinkDesigner";

export default function AdminReferralLinksPage() {
  return (
    <div dir="rtl" className="mx-auto w-full max-w-[1120px] space-y-5">
      <div className="rounded-[1.6rem] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white px-5 py-6 shadow-sm sm:px-7">
        <p className="text-xs font-black text-violet-700">رشد و دعوت کاربران</p>
        <h1 className="mt-2 text-2xl font-black text-slate-950">مدیریت لینک‌های دعوت</h1>
        <p className="mt-2 max-w-3xl text-sm font-medium leading-8 text-slate-600">لینک استاندارد بدون وابستگی به حساب کاربری بساز، بازدید و ثبت‌نام هر لینک را بررسی کن و دعوت‌نامه‌های شخصی سازندگان را در همین بخش مدیریت کن. دعوت‌نامه‌های شخصی مستقل از پاداش رفرال هستند.</p>
      </div>
      <ReferralLinkDesigner mode="admin" />
    </div>
  );
}
