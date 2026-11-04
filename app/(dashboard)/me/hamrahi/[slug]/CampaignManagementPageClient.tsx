"use client";

import { useState } from "react";
import { CampaignManageDetail, type MyCampaign } from "../../_components/CampaignsDashboardPanel";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { fetchDashboardJson } from "@/lib/dashboard/client-request";
import { Trash2, X } from "lucide-react";

type Props = {
  campaign: MyCampaign;
  workspaceId: string;
};

export default function CampaignManagementPageClient({ campaign, workspaceId }: Props) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const workspaceQuery = workspaceId ? `&workspace=${encodeURIComponent(workspaceId)}` : "";
  const listHref = `/me?view=campaigns${workspaceQuery}`;
  const editHref = `/me/hamrahi/${encodeURIComponent(campaign.slug)}/edit${workspaceId ? `?workspace=${encodeURIComponent(workspaceId)}` : ""}`;

  async function deleteCampaign() {
    if (deleting) return;
    setDeleting(true);
    try {
      await fetchDashboardJson(
        `/api/campaigns/${encodeURIComponent(campaign.slug)}`,
        { method: "DELETE" },
        { requireOk: true },
      );
      showDashboardToast({ type: "success", title: "همراهی حذف شد" });
      window.location.assign(listHref);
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
    <main
      dir="rtl"
      className="min-h-screen bg-[#fbf9ff] px-3 pb-10 pt-4 text-slate-950 sm:px-5 md:px-6"
    >
      <div className="mx-auto w-full max-w-[1280px]">
        <CampaignManageDetail
          item={campaign}
          onBack={() => window.location.assign(listHref)}
          onEdit={() => window.location.assign(editHref)}
          onDelete={() => setConfirmDelete(true)}
        />
      </div>

      {confirmDelete ? (
        <ModalPortal onClose={() => { if (!deleting) setConfirmDelete(false); }}>
          <div
            className="w-full max-w-sm rounded-[1.8rem] border border-rose-100 bg-white p-5 text-right shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600">
                  <Trash2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-slate-900">حذف همراهی</h2>
                  <p className="mt-1 text-xs font-bold text-slate-500">
                    همراهی «{campaign.title}» حذف شود؟
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                aria-label="بستن"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 text-xs font-bold leading-6 text-slate-500">
              حذف همراهی طبق قوانین بایگانی و تسویه رواج بررسی می‌شود.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void deleteCampaign()}
                className="min-h-11 flex-1 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white disabled:opacity-50"
              >
                {deleting ? "در حال حذف…" : "تایید حذف"}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="min-h-11 rounded-2xl bg-slate-100 px-4 text-sm font-black text-slate-700"
              >
                انصراف
              </button>
            </div>
          </div>
        </ModalPortal>
      ) : null}
    </main>
  );
}
