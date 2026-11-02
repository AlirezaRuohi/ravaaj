"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useHasMounted } from "@/lib/hooks/useHasMounted";

type UserNameResult = { found: boolean; name: string };
const nameCache = new Map<string, UserNameResult>();
const activeRequests = new Map<string, Promise<UserNameResult>>();

async function getUserName(id: string): Promise<UserNameResult> {
  const cached = nameCache.get(id);
  if (cached) return cached;
  const active = activeRequests.get(id);
  if (active) return active;
  const request = (async () => {
    const response = await fetch(`/api/admin/user-display-name?id=${encodeURIComponent(id)}`, {
      cache: "no-store",
      credentials: "include",
      signal: AbortSignal.timeout(10000),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(response.status === 403 ? "دسترسی به اطلاعات کاربر مجاز نیست" : "دریافت نام کاربر ناموفق بود");
    const result: UserNameResult = { found: payload.found === true, name: String(payload.name ?? "") };
    if (nameCache.size >= 300) nameCache.clear();
    nameCache.set(id, result);
    return result;
  })();
  activeRequests.set(id, request);
  try {
    return await request;
  } finally {
    activeRequests.delete(id);
  }
}

type Position = { left: number; top: number };
export function AdminUserIdTooltip({
  userId,
  knownName,
  className = "",
}: {
  userId: string;
  knownName?: string | null;
  className?: string;
}) {
  const id = userId.trim();
  const mounted = useHasMounted();
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const [result, setResult] = useState<UserNameResult | null>(null);
  const [error, setError] = useState("");
  const known = knownName?.trim() || (id.toUpperCase() === "ADMIN" ? "ثبت شده توسط مدیر" : "");
  const enabled = Boolean(id && id !== "—");
  useEffect(() => {
    if (!visible || !enabled || known) return;
    let active = true;
    const cached = nameCache.get(id);
    if (cached) return;
    getUserName(id).then((user) => {
      if (active) { setResult(user); setError(""); }
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "دریافت نام کاربر ناموفق بود");
    });
    return () => { active = false; };
  }, [enabled, id, known, visible]);

  useEffect(() => {
    if (!visible) return;
    const hide = () => setVisible(false);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [visible]);

  function open() {
    if (!enabled) return;
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 264;
    const tooltipHeight = 72;
    const top = rect.bottom + tooltipHeight + 8 <= window.innerHeight - 8
      ? rect.bottom + 8
      : Math.max(8, rect.top - tooltipHeight - 8);
    setPosition({
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
      top,
    });
    setVisible(true);
    setError("");
  }
  const current = result ?? nameCache.get(id);
  const message = known ? `نام کاربر: ${known}` : error
    ? error
    : current ? (current.found ? `نام کاربر: ${current.name || "نام ثبت نشده"}` : "کاربر با این شناسه پیدا نشد")
      : "در حال دریافت اطلاعات کاربر…";
  const loading = !known && !current && !error;
  return (
    <>
      <span
        ref={ref}
        tabIndex={enabled ? 0 : undefined}
        onPointerEnter={open}
        onPointerLeave={() => setVisible(false)}
        onFocus={open}
        onBlur={() => setVisible(false)}
        className={`inline-block max-w-full cursor-help break-all rounded-sm outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 ${className}`}
        aria-label={enabled ? `شناسه کاربر ${id}؛ برای مشاهده نام مکث کنید` : undefined}
      >
        <span dir="ltr">{userId}</span>
      </span>
      {mounted && visible && position ? createPortal(
        <span
          role="tooltip"
          dir="rtl"
          className="pointer-events-none fixed z-[9999] flex max-w-[min(264px,calc(100vw-16px))] items-center gap-2 rounded-xl border border-violet-100 bg-slate-900 px-3 py-2 text-xs font-bold leading-6 text-white shadow-xl"
          style={{ left: position.left, top: position.top }}
        >
          {loading ? <span aria-hidden="true" className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : null}
          <span aria-live="polite">{message}</span>
        </span>,
        document.body,
      ) : null}
    </>
  );
}
