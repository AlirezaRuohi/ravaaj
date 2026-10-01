"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";

type PublisherWorkspace = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  avatar: string | null;
  role: string;
  plusBadge?: boolean;
  displayType?: "person" | "organization";
};

type WorkspacesPayload = {
  workspaces?: PublisherWorkspace[];
  activeWorkspaceId?: string | null;
};

const CONTENT_ROLES = new Set(["owner", "admin", "content"]);

export function PublisherIdentitySelector({
  value,
  onChange,
  disabled = false,
}: {
  value: string | null;
  onChange: (workspaceId: string) => void;
  disabled?: boolean;
}) {
  const searchParams = useSearchParams();
  const preferredWorkspaceId = searchParams.get("workspace")?.trim() || null;
  const [items, setItems] = useState<PublisherWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("WORKSPACES_UNAVAILABLE");
        return response.json() as Promise<WorkspacesPayload>;
      })
      .then((data) => {
        if (!alive) return;
        const allowed = (data.workspaces ?? []).filter((item) => CONTENT_ROLES.has(item.role));
        setItems(allowed);
        if (!value) {
          const preferred =
            allowed.find((item) => item.id === preferredWorkspaceId) ??
            allowed.find((item) => item.id === data.activeWorkspaceId) ??
            allowed.find((item) => item.type === "personal") ??
            allowed[0];
          if (preferred) onChange(preferred.id);
        }
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [onChange, preferredWorkspaceId, value]);

  const selected = useMemo(
    () => items.find((item) => item.id === value) ?? null,
    [items, value],
  );

  if (loading) {
    return (
      <div className="flex min-h-12 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        در حال دریافت هویت‌های قابل انتشار…
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">
        هویت قابل استفاده برای انتشار پیدا نشد. از بخش{" "}
        <Link href="/me/workspaces?view=identity" className="font-black underline">
          مدیریت هویت‌ها
        </Link>{" "}
        یک هویت شخصی یا مستقل آماده کن.
      </div>
    );
  }

  return (
    <div className="relative" dir="rtl">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-violet-100 bg-white px-3 text-right shadow-sm outline-none transition hover:border-violet-200 focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {selected ? (
          <IdentityAvatar
            avatar={selected.avatar}
            name={selected.displayName}
            plusBadge={selected.plusBadge === true}
            className="h-10 w-10"
            avatarClassName="rounded-xl"
          />
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
            <Loader2 className="h-4 w-4 animate-spin" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] font-black text-slate-400">انتشار به نام</span>
          <strong className="mt-0.5 block truncate text-sm font-black text-slate-900">
            {selected?.displayName ?? "در حال انتخاب هویت…"}
          </strong>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div
          className="absolute left-0 right-0 z-[120] mt-2 overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_24px_70px_rgba(76,29,149,0.18)]"
          role="listbox"
        >
          <p className="px-2 pb-2 pt-1 text-[10px] font-black text-slate-400">
            هویتی را انتخاب کن که این محتوا واقعاً به نام آن منتشر می‌شود.
          </p>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {items.map((item) => {
              const active = item.id === selected?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-right transition ${active ? "bg-violet-50" : "hover:bg-violet-50/60"}`}
                >
                  <IdentityAvatar
                    avatar={item.avatar}
                    name={item.displayName}
                    plusBadge={item.plusBadge === true}
                    className="h-10 w-10"
                    avatarClassName="rounded-xl"
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-xs font-black text-slate-900">{item.displayName}</strong>
                    <small className="mt-0.5 block text-[10px] font-bold text-slate-400">
                      {item.displayType === "person" || item.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {item.role}
                    </small>
                  </span>
                  {active ? <Check className="h-4 w-4 shrink-0 text-violet-700" /> : null}
                </button>
              );
            })}
          </div>
          <Link
            href="/me/workspaces?view=identity"
            className="mt-2 block rounded-xl border border-violet-100 px-3 py-2 text-center text-[11px] font-black text-violet-700 no-underline"
          >
            مدیریت هویت‌ها
          </Link>
        </div>
      ) : null}
    </div>
  );
}
