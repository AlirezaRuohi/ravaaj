import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = { title: "اتصال قطع است | رواج", robots: { index: false, follow: false } };

export default function OfflinePage() {
  return <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-5"><section className="w-full max-w-md rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-xl shadow-violet-100/60"><Image src="/icons/ravaj.svg" alt="رواج" width={88} height={88} className="mx-auto h-20 w-20" priority /><h1 className="mt-5 text-2xl font-black text-slate-950">اتصال اینترنت در دسترس نیست</h1><p className="mt-3 text-sm font-bold leading-7 text-slate-500">پس از وصل‌شدن اینترنت، صفحه را دوباره بارگذاری کن. اطلاعات حساب و عملیات پرداخت به‌صورت آفلاین ذخیره نمی‌شوند.</p><Link href="/" className="mt-6 inline-flex rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white">تلاش دوباره</Link></section></main>;
}
