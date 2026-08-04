"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronRight, LayoutDashboard, Loader2, Rocket, Trash2, X } from "lucide-react";
import {
  CampaignManageDetail,
  type MyCampaign,
} from "../../_components/CampaignsDashboardPanel";
import {
  DashboardToastHost,
  showDashboardToast,
} from "@/components/dashboard/DashboardToast";
import { ModalPortal } from "@/components/dashboard/ModalPortal";

export default function CampaignManagementPageClient({
  initialCampaign,
}: {
  initialCampaign: MyCampaign;
}) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function returnToCampaigns() {
    router.push("/me?view=campaigns");
  }

  function editCampaign() {
    router.push(`/me?view=hamrahi-submit&edit=${encodeURIComponent(initialCampaign.slug)}`);
  }

  async function deleteCampaign() {
    if (deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/campaigns/${encodeURIComponent(initialCampaign.slug)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "حذف همراهی ناموفق بود.");
      showDashboardToast({ type: "delete", title: "همراهی حذف شد" });
      window.setTimeout(() => router.replace("/me?view=campaigns"), 350);
    } catch (error) {
      showDashboardToast({
        type: "error",
        title: "حذف همراهی ناموفق بود",
        description: error instanceof Error ? error.message : "دوباره تلاش کن.",
      });
      setDeleting(false);
    }
  }

  return (
    <main dir="rtl" className="campaign-management-page min-h-screen bg-[radial-gradient(circle_at_15%_0%,rgba(221,214,254,.48),transparent_32%),linear-gradient(180deg,#faf9ff_0%,#f7f7fb_48%,#fbfbfd_100%)] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-violet-100/80 bg-white/88 backdrop-blur-2xl">
        <div className="mx-auto flex min-h-16 w-full max-w-[1560px] items-center justify-between gap-3 px-3 sm:px-5 md:px-6 xl:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/me?view=campaigns" aria-label="بازگشت به همراهی‌های داشبورد" className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 ring-1 ring-violet-100 transition hover:bg-violet-100">
              <Image src="/icons/ravaj.svg" alt="" width={34} height={34} unoptimized className="h-8 w-8 object-contain" />
            </Link>
            <div className="min-w-0 text-right">
              <div className="flex items-center gap-2 text-[10px] font-black text-violet-700"><Rocket className="h-3.5 w-3.5" /> فضای مدیریت همراهی</div>
              <p className="mt-0.5 truncate text-sm font-black text-slate-900">{initialCampaign.title}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link href="/me" className="hidden h-10 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 text-[11px] font-black text-slate-600 transition hover:bg-violet-50 hover:text-violet-700 sm:inline-flex"><LayoutDashboard className="h-4 w-4" /> داشبورد</Link>
            <button type="button" onClick={returnToCampaigns} className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-violet-700 px-3.5 text-[11px] font-black text-white transition hover:bg-violet-800"><ChevronRight className="h-4 w-4" /> همراهی‌های من</button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1560px] px-3 pb-10 pt-4 sm:px-5 sm:pt-5 md:px-6 xl:px-8">
        <CampaignManageDetail
          item={initialCampaign}
          onBack={returnToCampaigns}
          onEdit={editCampaign}
          onDelete={() => setDeleteOpen(true)}
        />
      </div>

      {deleteOpen ? (
        <ModalPortal onClose={() => !deleting && setDeleteOpen(false)}>
          <section onClick={(event) => event.stopPropagation()} className="dashboard-panel-enter w-full max-w-md overflow-hidden rounded-[1.8rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(76,29,149,0.2)]">
            <div className="relative bg-gradient-to-l from-rose-50 via-white to-violet-50 p-5">
              <button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} aria-label="بستن" className="absolute left-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-white text-slate-400 ring-1 ring-slate-100 transition hover:text-slate-700 disabled:opacity-50"><X className="h-4 w-4" /></button>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-100 text-rose-600"><Trash2 className="h-5 w-5" /></span>
              <h2 className="mt-4 text-lg font-black text-slate-950">حذف همراهی</h2>
              <p className="mt-2 text-xs font-bold leading-6 text-slate-500">همراهی «{initialCampaign.title}» و اطلاعات وابسته به آن برای همیشه حذف می‌شود. این عملیات قابل بازگشت نیست.</p>
            </div>
            <div className="flex gap-2 p-5 pt-4">
              <button type="button" disabled={deleting} onClick={deleteCampaign} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white transition hover:bg-rose-700 disabled:opacity-50">{deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} {deleting ? "در حال حذف…" : "حذف برای همیشه"}</button>
              <button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="h-11 rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200 disabled:opacity-50">انصراف</button>
            </div>
          </section>
        </ModalPortal>
      ) : null}

      <DashboardToastHost />

      <style jsx global>{`
        .campaign-management-page button:not(:disabled) { cursor: pointer; }
        .campaign-management-page .dashboard-card {
          border: 1px solid rgba(237, 233, 254, 0.95);
          background: rgba(255, 255, 255, 0.9);
          border-radius: 1.65rem;
          box-shadow: 0 18px 60px rgba(76, 29, 149, 0.06);
          backdrop-filter: blur(18px);
        }
        .campaign-management-page .dashboard-panel-enter,
        .dashboard-panel-enter {
          animation: campaignManagementEnter 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
          transform-origin: center bottom;
        }
        @keyframes campaignManagementEnter {
          from { opacity: 0; transform: translate3d(0, 14px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        @media (max-width: 640px) {
          .campaign-management-page .dashboard-card {
            border-radius: 1.25rem;
            box-shadow: 0 12px 34px rgba(76, 29, 149, 0.05);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .campaign-management-page .dashboard-panel-enter,
          .dashboard-panel-enter { animation: none; }
        }
      `}</style>
    </main>
  );
}
