"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, Loader2, UserRound } from "lucide-react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { useEffect, useMemo, useState } from "react";

type WorkspaceItem = {
  id: string;
  type: "personal" | "organization";
  displayName: string;
  slug: string;
  avatar: string | null;
  role: string;
  plusBadge: boolean;
  publicProfileHref?: string | null;
};

export default function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedId = searchParams.get("workspace");
  const [items, setItems] = useState<WorkspaceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/me/workspaces", { credentials: "include", cache: "no-store" })
      .then(async (response) => (response.ok ? response.json() : { workspaces: [] }))
      .then((data: { workspaces?: WorkspaceItem[] }) => {
        if (alive) setItems(data.workspaces ?? []);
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
  }, []);

  const selected = useMemo(
    () =>
      items.find((item) => item.id === requestedId) ??
      items.find((item) => item.type === "personal") ??
      items[0] ??
      null,
    [items, requestedId],
  );

  function workspaceHref(workspaceId: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("workspace", workspaceId);
    const query = params.toString();
    return pathname + (query ? "?" + query : "");
  }

  if (loading) {
    return (
      <div
        className={
          "flex items-center gap-2 rounded-2xl border border-violet-100 bg-white text-xs font-black text-slate-400 " +
          (compact ? "h-10 px-3" : "h-11 px-3")
        }
      >
        <Loader2 className="h-4 w-4 animate-spin" />
        هویت…
      </div>
    );
  }

  if (!selected) {
    return (
      <Link
        href="/me/workspaces?view=identity"
        className={
          "inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white font-black text-violet-700 no-underline " +
          (compact ? "h-10 px-3 text-[11px]" : "h-11 px-3 text-xs")
        }
      >
        <UserRound className="h-4 w-4" />
        هویت عمومی
      </Link>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={
          "flex w-full items-center gap-2 rounded-2xl border border-violet-100 bg-white text-right font-black text-slate-700 shadow-sm transition hover:border-violet-200 " +
          (compact ? "h-10 px-2.5 text-[11px]" : "h-11 px-3 text-xs")
        }
      >
        <IdentityAvatar
          avatar={selected.avatar}
          name={selected.displayName}
          plusBadge={selected.plusBadge}
          className="h-8 w-8"
          avatarClassName="rounded-xl bg-violet-50 text-[10px] font-black text-violet-700"
        />
        <span className="min-w-0 flex-1 truncate">{selected.displayName}</span>
        <ChevronDown
          className={
            "h-4 w-4 shrink-0 text-slate-400 transition " + (open ? "rotate-180" : "")
          }
        />
      </button>

      {open ? (
        <div className="absolute left-0 right-0 z-[90] mt-2 min-w-[280px] overflow-hidden rounded-2xl border border-violet-100 bg-white p-2 shadow-[0_18px_55px_rgba(76,29,149,.16)]">
          <p className="px-2 pb-2 pt-1 text-[10px] font-black text-slate-400">
            فعالیت به نام…
          </p>
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {items.map((item) => {
              return (
                <Link
                  key={item.id}
                  href={workspaceHref(item.id)}
                  onClick={() => setOpen(false)}
                  className={
                    "flex items-center gap-2 rounded-xl px-2 py-2 text-right no-underline transition hover:bg-violet-50 " +
                    (item.id === selected.id ? "bg-violet-50" : "")
                  }
                >
                  <IdentityAvatar
                    avatar={item.avatar}
                    name={item.displayName}
                    plusBadge={item.plusBadge}
                    className="h-8 w-8"
                    avatarClassName="rounded-xl bg-white text-[10px] font-black text-violet-700 ring-1 ring-violet-100"
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-xs font-black text-slate-800">
                      {item.displayName}
                    </strong>
                    <small className="mt-0.5 block text-[10px] font-bold text-slate-400">
                      {item.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {item.role}
                    </small>
                  </span>
                </Link>
              );
            })}
          </div>

          <Link
            href="/me/workspaces?view=identity"
            onClick={() => setOpen(false)}
            className="mt-2 block rounded-xl border border-violet-100 px-3 py-2 text-center text-[11px] font-black text-violet-700 no-underline"
          >
            مدیریت هویت‌ها
          </Link>
        </div>
      ) : null}
    </div>
  );
}
