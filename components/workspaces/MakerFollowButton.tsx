"use client";
import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";

export default function MakerFollowButton({
  slug,
  initialActive = false,
  initialCount = 0,
}: {
  slug: string;
  initialActive?: boolean;
  initialCount?: number;
}) {
  const [active, setActive] = useState(initialActive); const [count, setCount] = useState(initialCount); const [busy, setBusy] = useState(false);
  useEffect(() => { fetch(`/api/makers/${encodeURIComponent(slug)}/follow`, { credentials: "include", cache: "no-store" }).then((r) => r.json()).then((d) => { setActive(Boolean(d.active)); setCount(Number(d.count ?? 0)); }).catch(() => {}); }, [slug]);
  async function toggle() { setBusy(true); try { const r = await fetch(`/api/makers/${encodeURIComponent(slug)}/follow`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !active }) }); const d = await r.json(); if (r.status === 401) { window.location.href = `/auth2?next=${encodeURIComponent(`/makers/${slug}`)}`; return; } if (!r.ok) throw new Error(d.message || "خطا"); setActive(Boolean(d.active)); setCount(Number(d.count ?? 0)); } catch {} finally { setBusy(false); } }
  return <button type="button" aria-pressed={active} onClick={() => void toggle()} disabled={busy} className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-xs font-black transition disabled:opacity-50 ${active ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-violet-700"}`}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : active ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}{active ? "دنبال می‌کنی" : "دنبال کردن"}<span className="opacity-70">{count.toLocaleString("fa-IR")}</span></button>;
}
