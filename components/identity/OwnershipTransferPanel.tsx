"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import Link from "next/link";
import { ArrowLeftRight, Loader2, ShieldAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type WorkspaceOption = {
  id: string;
  displayName: string;
  role: string;
  type: "personal" | "organization";
};

type Item = { id: string; slug: string; title: string; status: string };
type RelatedPayload = {
  products: { count: number; items: Item[] };
  needs: { count: number; items: Item[] };
  campaigns: { count: number; items: Item[] };
};

const EMPTY: RelatedPayload = {
  products: { count: 0, items: [] },
  needs: { count: 0, items: [] },
  campaigns: { count: 0, items: [] },
};

export default function OwnershipTransferPanel({
  sourceWorkspaceId,
  canTransfer,
}: {
  sourceWorkspaceId: string;
  canTransfer: boolean;
}) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [related, setRelated] = useState<RelatedPayload>(EMPTY);
  const [entityType, setEntityType] = useState<"product" | "need" | "campaign">("product");
  const [slug, setSlug] = useState("");
  const [targetWorkspaceId, setTargetWorkspaceId] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    const [workspaceResponse, relatedResponse] = await Promise.all([
      fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" }),
      fetch(`/api/me/workspaces/${encodeURIComponent(sourceWorkspaceId)}/related-content?limit=50`, {
        credentials: "include",
        cache: "no-store",
      }),
    ]);
    const workspaceData = await workspaceResponse.json().catch(() => ({})) as { workspaces?: WorkspaceOption[]; message?: string };
    const relatedData = await relatedResponse.json().catch(() => ({})) as Partial<RelatedPayload> & { message?: string };
    if (!workspaceResponse.ok) throw new Error(workspaceData.message || "دریافت هویت‌ها ناموفق بود.");
    if (!relatedResponse.ok) throw new Error(relatedData.message || "دریافت محتوای هویت ناموفق بود.");

    setWorkspaces((workspaceData.workspaces ?? []).filter((item) => ["owner", "admin"].includes(item.role)));
    setRelated({
      products: relatedData.products ?? EMPTY.products,
      needs: relatedData.needs ?? EMPTY.needs,
      campaigns: relatedData.campaigns ?? EMPTY.campaigns,
    });
  }, [sourceWorkspaceId]);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      if (!alive) return;
      setLoading(true);
      setMessage(null);
      setSlug("");
      setTargetWorkspaceId("");
      setAcknowledged(false);
      try {
        await load();
      } catch (error) {
        if (alive) setMessage({ type: "error", text: error instanceof Error ? error.message : "دریافت اطلاعات انتقال ناموفق بود." });
      } finally {
        if (alive) setLoading(false);
      }
    });
    return () => { alive = false; cancel(); };
  }, [load]);

  const targets = useMemo(
    () => workspaces.filter((item) => item.id !== sourceWorkspaceId),
    [sourceWorkspaceId, workspaces],
  );
  const items = entityType === "product" ? related.products.items : entityType === "need" ? related.needs.items : related.campaigns.items;
  const count = entityType === "product" ? related.products.count : entityType === "need" ? related.needs.count : related.campaigns.count;

  async function transfer() {
    if (!canTransfer || submitting || !slug || !targetWorkspaceId || !acknowledged) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const response = await fetch("/api/me/workspaces/ownership-transfer", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceWorkspaceId,
          targetWorkspaceId,
          entityType,
          slug,
        }),
      });
      const data = await response.json().catch(() => ({})) as {
        ok?: boolean;
        message?: string;
        result?: { title?: string; warnings?: string[] };
      };
      if (!response.ok || !data.ok) throw new Error(data.message || "انتقال مالکیت ناموفق بود.");
      const warnings = data.result?.warnings ?? [];
      setMessage({
        type: "success",
        text: `مالکیت «${data.result?.title || slug}» منتقل شد.${warnings.length ? ` ${warnings.join(" ")}` : ""}`,
      });
      showDashboardToast({ type: "success", title: "انتقال مالکیت تأیید شد", description: data.message || (warnings.length ? warnings.join(" ") : undefined) });
      setSlug("");
      setAcknowledged(false);
      await load();
      router.refresh();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "انتقال مالکیت ناموفق بود.";
      setMessage({ type: "error", text: errorMessage });
      showDashboardToast({ type: "error", title: "انتقال مالکیت ناموفق بود", description: errorMessage });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm sm:p-6" dir="rtl">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-700"><ArrowLeftRight className="h-4 w-4" /></span>
        <div>
          <h2 className="text-base font-black text-slate-950">انتقال مالکیت محتوا</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
            این عملیات از ویرایش نام هویت جداست. سازنده/نویسنده اولیه برای audit حفظ می‌شود و فقط مالک عمومی محتوا تغییر می‌کند.
          </p>
        </div>
      </div>

      {!canTransfer ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
          انتقال مالکیت به دسترسی مالک یا مدیر نیاز دارد.
        </div>
      ) : loading ? (
        <div className="mt-5 flex items-center gap-2 text-xs font-black text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />در حال دریافت محتوا…</div>
      ) : targets.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/50 p-4 text-xs font-bold leading-6 text-slate-600">
          برای انتقال، حداقل یک هویت دیگر لازم است. <Link href="/me/workspaces?view=identity" className="font-black text-violet-700 underline">هویت مستقل بساز</Link>.
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-600">نوع محتوا</span>
              <select
                value={entityType}
                onChange={(event) => { setEntityType(event.target.value as typeof entityType); setSlug(""); setAcknowledged(false); }}
                className="h-12 w-full rounded-[18px] border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none"
              >
                <option value="product">محصول</option>
                <option value="need">نیاز</option>
                <option value="campaign">همراهی</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-600">محتوا / شناسه ({count.toLocaleString("fa-IR")})</span>
              <input
                list={`ownership-transfer-${entityType}-${sourceWorkspaceId}`}
                value={slug}
                onChange={(event) => { setSlug(event.target.value.trim()); setAcknowledged(false); }}
                placeholder="شناسه محتوا را انتخاب یا وارد کن"
                autoComplete="off"
                dir="ltr"
                className="h-12 w-full rounded-[18px] border border-violet-100 bg-white px-3 text-left text-sm font-bold text-slate-700 outline-none"
              />
              <datalist id={`ownership-transfer-${entityType}-${sourceWorkspaceId}`}>
                {items.map((item) => <option key={item.id} value={item.slug}>{item.title} — {item.status}</option>)}
              </datalist>
              <span className="mt-1 block text-[10px] font-bold leading-5 text-slate-400">
                {count > items.length
                  ? "۵۰ مورد تازه پیشنهاد می‌شوند؛ شناسه محتوای قدیمی‌تر را هم می‌توانی مستقیم وارد کنی."
                  : "از پیشنهادها انتخاب کن یا شناسه دقیق محتوا را وارد کن."}
              </span>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-black text-slate-600">هویت مقصد</span>
              <select
                value={targetWorkspaceId}
                onChange={(event) => { setTargetWorkspaceId(event.target.value); setAcknowledged(false); }}
                className="h-12 w-full rounded-[18px] border border-violet-100 bg-white px-3 text-sm font-bold text-slate-700 outline-none"
              >
                <option value="">انتخاب هویت مقصد</option>
                {targets.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
              </select>
            </label>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-4">
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} className="mt-1 h-4 w-4 accent-violet-700" />
            <span className="text-xs font-bold leading-6 text-amber-900">
              می‌دانم که این عملیات مالک عمومی را تغییر می‌دهد. محتوای دارای سابقه مالی قابل انتقال نیست؛ ظرفیت سهمیه مقصد قبل از انتقال بررسی می‌شود و رسانه/ابزارهای محصول همراه مالک جدید می‌روند.
            </span>
          </label>
          <button
            type="button"
            disabled={submitting || !slug || !targetWorkspaceId || !acknowledged}
            onClick={() => void transfer()}
            className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-[18px] bg-violet-700 px-5 text-sm font-black text-white disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldAlert className="h-4 w-4" />}
            انتقال مالکیت
          </button>
        </>
      )}

      {message ? (
        <div className={`mt-4 rounded-2xl border p-4 text-xs font-black leading-6 ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
          {message.text}
        </div>
      ) : null}
    </section>
  );
}
