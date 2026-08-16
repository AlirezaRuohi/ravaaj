"use client";

import Link from "next/link";
import { Building2, Check, ChevronDown, Loader2, Plus, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type WorkspaceItem = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  role: "owner" | "admin" | "content" | "finance";
  organizationType: "startup" | "company" | "brand" | "team" | "other" | null;
  verificationStatus: "unverified" | "pending" | "verified" | "rejected" | null;
};

function organizationLabel(type: WorkspaceItem["organizationType"]) {
  if (type === "startup") return "استارتاپ";
  if (type === "company") return "شرکت";
  if (type === "brand") return "برند";
  if (type === "team") return "تیم";
  return "کسب‌وکار";
}

export default function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<WorkspaceItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelStyle, setPanelStyle] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("workspace request failed");
        return response.json() as Promise<{ workspaces?: WorkspaceItem[]; activeWorkspaceId?: string | null }>;
      })
      .then((data) => {
        if (!alive) return;
        setItems(data.workspaces ?? []);
        setActiveId(data.activeWorkspaceId ?? null);
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return;

    const placePanel = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(310, Math.max(260, window.innerWidth - 24));
      const preferredLeft = Math.min(Math.max(12, rect.right - width), window.innerWidth - width - 12);
      setPanelStyle({ top: rect.bottom + 8, left: preferredLeft, width });
    };

    const cancelInitialPlacement = scheduleEffectTask(placePanel);
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("resize", placePanel);
    window.addEventListener("scroll", placePanel, true);
    return () => {
      cancelInitialPlacement();
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", placePanel);
      window.removeEventListener("scroll", placePanel, true);
    };
  }, [open]);

  const active = items.find((item) => item.id === activeId) ?? items[0] ?? null;
  if (loading) {
    return <span className="inline-flex h-10 min-w-32 items-center justify-center rounded-2xl border border-violet-100 bg-white text-violet-600"><Loader2 className="h-4 w-4 animate-spin" /></span>;
  }
  if (!active) return null;

  async function switchWorkspace(workspaceId: string) {
    if (workspaceId === activeId) { setOpen(false); return; }
    setSwitching(workspaceId);
    try {
      const response = await fetch("/api/me/workspaces/active", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId }),
      });
      if (!response.ok) return;
      setActiveId(workspaceId);
      setOpen(false);
      window.dispatchEvent(new CustomEvent("ravaj:workspace-changed", { detail: { workspaceId } }));
      window.location.reload();
    } finally {
      setSwitching(null);
    }
  }

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={`flex min-w-0 items-center gap-2 rounded-2xl border border-violet-100 bg-white text-right shadow-sm transition hover:border-violet-200 hover:bg-violet-50/50 ${compact ? "h-10 max-w-52 px-2.5" : "h-12 max-w-64 px-3"}`}
      >
        <span className={`grid shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 ${compact ? "h-7 w-7" : "h-8 w-8"}`}>
          {active.type === "organization" ? <Building2 className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block truncate text-xs font-black text-slate-800">{active.displayName}</strong>
          {!compact ? <span className="block truncate text-[10px] font-bold text-slate-400">{active.type === "organization" ? organizationLabel(active.organizationType) : "حساب شخصی"}</span> : null}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && panelStyle && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              dir="rtl"
              className="fixed z-[9999] overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 text-right shadow-[0_22px_60px_rgba(76,29,149,.16)]"
              style={{ top: panelStyle.top, left: panelStyle.left, width: panelStyle.width }}
            >
              <p className="px-2 pb-2 pt-1 text-[10px] font-black text-slate-400">فعالیت از طرف</p>
              <div className="max-h-72 space-y-1 overflow-y-auto">
                {items.map((item) => (
                  <button key={item.id} type="button" onClick={() => void switchWorkspace(item.id)} disabled={Boolean(switching)} className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2.5 text-right transition hover:bg-violet-50 disabled:opacity-60">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-600">
                      {item.type === "organization" ? <Building2 className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-black text-slate-800">{item.displayName}</span>
                      <span className="block text-[10px] font-bold text-slate-400">{item.type === "organization" ? organizationLabel(item.organizationType) : "حساب شخصی"} · {item.role}</span>
                    </span>
                    {switching === item.id ? <Loader2 className="h-4 w-4 animate-spin text-violet-600" /> : item.id === activeId ? <Check className="h-4 w-4 text-emerald-600" /> : null}
                  </button>
                ))}
              </div>
              <div className="mt-2 border-t border-slate-100 pt-2">
                <Link href="/me/workspaces" className="flex items-center gap-2 rounded-xl px-2.5 py-2.5 text-xs font-black text-violet-700 no-underline transition hover:bg-violet-50" onClick={() => setOpen(false)}>
                  <Plus className="h-4 w-4" /> مدیریت حساب‌ها و تیم‌ها
                </Link>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
