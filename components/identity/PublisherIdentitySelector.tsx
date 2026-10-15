"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";

export type PublisherWorkspace = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  avatar: string | null;
  role: string;
  plusBadge?: boolean;
  displayType?: "person" | "organization";
  publicProfileHref?: string | null;
};

type WorkspacesPayload = {
  workspaces?: PublisherWorkspace[];
  activeWorkspaceId?: string | null;
};

const CONTENT_ROLES = new Set(["owner", "admin", "content"]);

export function PublisherIdentitySelector({
  value,
  onChange,
  onIdentityChange,
  disabled = false,
}: {
  value: string | null;
  onChange: (workspaceId: string) => void;
  onIdentityChange?: (identity: PublisherWorkspace | null) => void;
  disabled?: boolean;
}) {
  const searchParams = useSearchParams();
  const preferredWorkspaceId = searchParams.get("workspace")?.trim() || null;
  const [items, setItems] = useState<PublisherWorkspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open || !items.length) return;
    const selectedIndex = items.findIndex((item) => item.id === value);
    const frame = window.requestAnimationFrame(() => {
      optionRefs.current[Math.max(0, selectedIndex)]?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, value, items]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKeys);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKeys);
    };
  }, [open]);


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

  useEffect(() => {
    onIdentityChange?.(selected);
  }, [onIdentityChange, selected]);

  const planLabel = (item: PublisherWorkspace) => item.plusBadge ? "رواج پلاس" : "رایگان";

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

  if (items.length === 1) {
    const only = items[0];
    return (
      <div className="rounded-2xl border border-violet-100 bg-white p-3 shadow-sm" dir="rtl">
        <div className="flex items-center gap-3">
          <IdentityAvatar
            avatar={only.avatar}
            name={only.displayName}
            plusBadge={only.plusBadge === true}
            className="h-10 w-10"
            avatarClassName="rounded-xl"
          />
          <span className="min-w-0 flex-1 text-right">
            <span className="block text-[10px] font-black text-slate-400">انتشار به نام</span>
            <strong className="mt-0.5 block truncate text-sm font-black text-slate-900">{only.displayName}</strong>
            <small className="mt-1 block text-[10px] font-bold text-slate-400">
              {only.displayType === "person" || only.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {planLabel(only)}
            </small>
          </span>
          <Link
            href={`/me/workspaces?view=identity&workspace=${encodeURIComponent(only.id)}`}
            className="shrink-0 rounded-xl border border-violet-100 px-3 py-2 text-[10px] font-black text-violet-700 no-underline"
          >
            ویرایش نام و تصویر
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative min-w-0" dir="rtl">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="انتخاب هویت منتشرکننده"
        className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border border-violet-100 bg-white px-3 text-right shadow-sm outline-none transition hover:border-violet-200 focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-60"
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
          className="absolute inset-x-0 z-[120] mt-2 min-w-0 max-w-full overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_24px_70px_rgba(76,29,149,0.18)]"
          role="listbox"
        >
          <p className="px-2 pb-2 pt-1 text-[10px] font-black text-slate-400">
            هویتی را انتخاب کن که این محتوا واقعاً به نام آن منتشر می‌شود.
          </p>
          <div className="ravaj-connection-scroll max-h-[min(18rem,45dvh)] space-y-1 overflow-y-auto overscroll-contain">
            {items.map((item) => {
              const active = item.id === selected?.id;
              return (
                <button
                  key={item.id}
                  ref={(element) => { optionRefs.current[items.indexOf(item)] = element; }}
                  type="button"
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && event.key !== "Home" && event.key !== "End") return;
                    event.preventDefault();
                    const index = items.indexOf(item);
                    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
                      : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                    optionRefs.current[next]?.focus();
                  }}
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(item.id);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-right transition focus-visible:outline-2 focus-visible:outline-violet-500 motion-reduce:transition-none ${active ? "bg-violet-50" : "hover:bg-violet-50/60"}`}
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
                      {item.displayType === "person" || item.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {planLabel(item)} · {item.role}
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


export function PublisherReviewCard({
  identity,
  contentLabel,
}: {
  identity: PublisherWorkspace | null;
  contentLabel: "محصول" | "نیاز" | "همراهی";
}) {
  if (!identity) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
        هویت منتشرکننده هنوز مشخص نشده است.
      </div>
    );
  }

  return (
    <div className="rounded-[22px] border border-violet-100 bg-violet-50/50 p-4 text-right" dir="rtl">
      <p className="text-[11px] font-black text-violet-700">هویت منتشرکننده</p>
      <div className="mt-3 flex items-center gap-3">
        <IdentityAvatar
          avatar={identity.avatar}
          name={identity.displayName}
          plusBadge={identity.plusBadge === true}
          className="h-11 w-11"
          avatarClassName="rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black leading-7 text-slate-900">
            این {contentLabel} با نام <strong>{identity.displayName}</strong> منتشر می‌شود.
          </p>
          <p className="mt-0.5 text-[10px] font-bold text-slate-400">
            {identity.plusBadge ? "رواج پلاس" : "رایگان"} · مالکیت همین هویت روی رکورد ذخیره می‌شود.
          </p>
        </div>
        <Link
          href={`/me/workspaces?view=identity&workspace=${encodeURIComponent(identity.id)}`}
          className="shrink-0 rounded-xl border border-violet-100 bg-white px-3 py-2 text-[10px] font-black text-violet-700 no-underline"
        >
          ویرایش هویت
        </Link>
      </div>
    </div>
  );
}
