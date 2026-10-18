import { ReferralLinkDesigner } from "@/components/referrals/ReferralLinkDesigner";

export default function AdminReferralLinksPage() {
  return (
    <div dir="rtl" className="space-y-5">
      <div className="rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white px-5 py-6 shadow-sm sm:px-7">
        <p className="text-xs font-black text-violet-700">رشد و دعوت کاربران</p>
        <h1 className="mt-2 text-2xl font-black text-slate-950">لینک‌های اختصاصی دعوت</h1>
        <p className="mt-2 max-w-3xl text-sm font-medium leading-8 text-slate-600">برای رواج یا هر کاربر یک لینک دعوت با آدرس، پیام و رنگ مستقل بساز. لینک‌های شخصی به مالک مربوط متصل می‌شوند و پاداش معرفی طبق قوانین فعلی رواج محاسبه می‌شود.</p>
      </div>
      <ReferralLinkDesigner mode="admin" />
    </div>
  );
}
