"use client";

import Link from "next/link";
import { Box, Inbox, Loader2, Rocket, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type PreviewKind = "products" | "needs" | "campaigns";

type WorkspaceItem = {
  id: string;
  type: "personal" | "organization";
  plusBadge?: boolean;
};

type RelatedItem = {
  slug: string;
  title: string;
  status: string;
};

type RelatedBucket = {
  count: number;
  items: RelatedItem[];
};

type RelatedPayload = {
  products: RelatedBucket;
  needs: RelatedBucket;
  campaigns: RelatedBucket;
};

const EMPTY: RelatedPayload = {
  products: { count: 0, items: [] },
  needs: { count: 0, items: [] },
  campaigns: { count: 0, items: [] },
};

const MODES: Array<{
  key: PreviewKind;
  label: string;
  roleLabel: string;
  icon: typeof Box;
}> = [
  { key: "products", label: "محصول", roleLabel: "سازندهٔ محصول", icon: Box },
  { key: "needs", label: "نیاز", roleLabel: "منتشرکنندهٔ نیاز", icon: Inbox },
  { key: "campaigns", label: "همراهی", roleLabel: "برگزارکنندهٔ همراهی", icon: Rocket },
];

function publicHref(kind: PreviewKind, item: RelatedItem) {
  if (!["approved", "published"].includes(item.status)) return null;
  if (kind === "products") return `/products/${encodeURIComponent(item.slug)}`;
  if (kind === "needs") return `/needs/${encodeURIComponent(item.slug)}`;
  return `/hamrahi/${encodeURIComponent(item.slug)}`;
}

function statusLabel(status: string) {
  if (status === "published" || status === "approved") return "منتشرشده";
  if (status === "pending_review") return "در انتظار بررسی";
  if (status === "draft") return "پیش‌نویس";
  if (status === "rejected") return "ردشده";
  return status || "ثبت‌شده";
}

export function IdentityImpactPreview({
  workspaceId,
  displayName,
  avatar,
}: {
  workspaceId?: string | null;
  displayName?: string | null;
  avatar?: string | null;
}) {
  const [mode, setMode] = useState<PreviewKind>("products");
  const [resolvedWorkspaceId, setResolvedWorkspaceId] = useState<string | null>(workspaceId ?? null);
  const [plusBadge, setPlusBadge] = useState(false);
  const [related, setRelated] = useState<RelatedPayload>(EMPTY);
  const [loadingRelated, setLoadingRelated] = useState(true);
  const [relatedError, setRelatedError] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : { workspaces: [] })
      .then((data: { workspaces?: WorkspaceItem[] }) => {
        if (!alive) return;
        const items = data.workspaces ?? [];
        const selected =
          items.find((item) => item.id === workspaceId) ??
          (!workspaceId ? items.find((item) => item.type === "personal") : null) ??
          null;
        setResolvedWorkspaceId(selected?.id ?? workspaceId ?? null);
        setPlusBadge(selected?.plusBadge === true);
      })
      .catch(() => {
        if (alive) setPlusBadge(false);
      });
    return () => { alive = false; };
  }, [workspaceId]);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      if (!alive) return;
      if (!resolvedWorkspaceId) {
        setRelated(EMPTY);
        setRelatedError("");
        setLoadingRelated(false);
        return;
      }

      setLoadingRelated(true);
      setRelatedError("");
      try {
        const response = await fetch(
          `/api/me/workspaces/${encodeURIComponent(resolvedWorkspaceId)}/related-content`,
          { credentials: "include", cache: "no-store" },
        );
        const data = await response.json().catch(() => ({})) as Partial<RelatedPayload> & { message?: string };
        if (!response.ok) throw new Error(data.message || "دریافت محتوای مرتبط ناموفق بود.");
        if (!alive) return;
        setRelated({
          products: data.products ?? EMPTY.products,
          needs: data.needs ?? EMPTY.needs,
          campaigns: data.campaigns ?? EMPTY.campaigns,
        });
      } catch (error) {
        if (!alive) return;
        setRelatedError(error instanceof Error ? error.message : "دریافت محتوای مرتبط ناموفق بود.");
        setRelated(EMPTY);
      } finally {
        if (alive) setLoadingRelated(false);
      }
    });
    return () => { alive = false; cancel(); };
  }, [resolvedWorkspaceId]);

  const activeMode = useMemo(() => MODES.find((item) => item.key === mode) ?? MODES[0], [mode]);
  const bucket = related[mode];
  const name = displayName?.trim() || "سازنده رواج";
  const ActiveIcon = activeMode.icon;

  return (
    <aside className="sticky top-24 rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
      <p className="text-xs font-black text-violet-700">پیش‌نمایش اثر هویت</p>
      <p className="mt-1 text-[11px] font-bold leading-5 text-slate-400">
        قبل از ذخیره ببین این نام و تصویر در نقش‌های عمومی مختلف چگونه دیده می‌شود.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {MODES.map((item) => {
          const Icon = item.icon;
          const active = item.key === mode;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              onClick={() => setMode(item.key)}
              className={`min-h-11 cursor-pointer rounded-2xl border px-2 py-3 text-center transition-[background-color,border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 ${active ? "border-violet-300 bg-violet-50 text-violet-800" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50/50"}`}
            >
              <Icon className="mx-auto h-4 w-4" />
              <span className="mt-1 block text-[10px] font-black">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-[24px] border border-violet-100 bg-[linear-gradient(145deg,#faf5ff,#fff)] p-4">
        <div className="flex items-center gap-3">
          <IdentityAvatar
            avatar={avatar}
            name={name}
            plusBadge={plusBadge}
            className="h-12 w-12"
            avatarClassName="rounded-2xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black text-violet-600">{activeMode.roleLabel}</p>
            <strong className="mt-0.5 block truncate text-sm font-black text-slate-950">{name}</strong>
          </div>
          <ActiveIcon className="h-5 w-5 shrink-0 text-violet-300" />
        </div>
        <div className="mt-4 rounded-2xl bg-white/90 p-3 ring-1 ring-violet-100">
          <p className="break-words text-xs font-black text-slate-800">
            {bucket.items[0]?.title || "پیش‌نمایش منتشرکننده"}
          </p>
          <p className="mt-1 text-[10px] font-bold text-slate-400">
            نام، تصویر و نشان پلاسِ مجاز از وضعیت واقعی همین هویت گرفته می‌شوند.
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-[20px] bg-violet-50/60 p-4">
        <div className="flex items-center gap-2 text-xs font-black text-slate-700">
          <ShieldCheck className="h-4 w-4 text-violet-700" />
          دامنهٔ اثر تغییر
        </div>
        <p className="mt-2 text-[11px] font-bold leading-6 text-slate-600">
          نام و تصویر این هویت در محتواهای عمومیِ مرتبط با آن به‌روزرسانی می‌شود.
        </p>
        <p className="mt-1 text-[10px] font-bold leading-5 text-slate-400">
          محتوای متعلق به هویت دیگر یا صرفاً ثبت‌شده توسط یک همکار تغییر نمی‌کند.
        </p>
      </div>

      <div className="mt-4 rounded-[20px] border border-violet-100 p-4">
        <div className="flex items-center justify-between gap-3">
          <strong className="text-xs font-black text-slate-800">محتوای مرتبط</strong>
          <span className="text-[10px] font-black text-violet-600">{bucket.count.toLocaleString("fa-IR")} مورد</span>
        </div>
        {loadingRelated ? (
          <div className="mt-3 flex items-center gap-2 text-[11px] font-bold text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            در حال دریافت…
          </div>
        ) : relatedError ? (
          <p className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-[11px] font-bold leading-5 text-rose-700" role="alert">
            {relatedError}
          </p>
        ) : bucket.items.length ? (
          <div className="mt-3 space-y-2">
            {bucket.items.map((item) => {
              const href = publicHref(mode, item);
              const content = (
                <>
                  <span className="min-w-0 flex-1 truncate text-[11px] font-black text-slate-700">{item.title}</span>
                  <span className="shrink-0 text-[9px] font-bold text-slate-400">{statusLabel(item.status)}</span>
                </>
              );
              return href ? (
                <Link key={item.slug} href={href} target="_blank" className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 no-underline transition-colors duration-150 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200">
                  {content}
                </Link>
              ) : (
                <div key={item.slug} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                  {content}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 text-[11px] font-bold leading-5 text-slate-400">
            هنوز محتوایی از این نوع به این هویت متصل نیست.
          </p>
        )}
      </div>

      <p className="mt-4 text-[10px] font-bold leading-5 text-slate-400">
        ایمیل، موبایل، نقش‌های داخلی، اعضای خصوصی و اطلاعات مالی در این پیش‌نمایش قرار نمی‌گیرند.
      </p>
    </aside>
  );
}
