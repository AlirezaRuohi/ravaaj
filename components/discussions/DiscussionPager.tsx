"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { readJsonResponse } from "@/lib/http/read-json-response";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

export function DiscussionPager<T>({ endpoint, initialCursor, field, onPage, onCursor, label }: {
  endpoint: string; initialCursor?: string | null; field: "discussions" | "replies";
  onPage: (items: T[]) => void; label: string;
  onCursor?: (cursor: string | null) => void;
}) {
  const [cursor, setCursor] = useState(initialCursor);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const cancel = scheduleEffectTask(() => { setCursor(initialCursor); setError(""); setPending(false); });
    return () => { cancel(); controller.current?.abort(); controller.current = null; };
  }, [endpoint, initialCursor]);
  if (!cursor) return null;
  async function load() {
    if (controller.current || !cursor) return;
    const current = new AbortController(); controller.current = current;
    setPending(true); setError("");
    try {
      const response = await fetch(`${endpoint}${endpoint.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}`, { credentials: "include", cache: "no-store", signal: current.signal });
      const data = await readJsonResponse<Record<string, unknown>>(response, label);
      if (!response.ok || !Array.isArray(data[field])) throw new Error("دریافت موارد بیشتر انجام نشد.");
      if (current.signal.aborted) return;
      onPage(data[field] as T[]);
      const next = typeof data.nextCursor === "string" ? data.nextCursor : null;
      setCursor(next); onCursor?.(next);
    } catch {
      if (!current.signal.aborted) setError("دریافت موارد بیشتر انجام نشد. دوباره تلاش کن.");
    } finally {
      if (!current.signal.aborted) { controller.current = null; setPending(false); }
    }
  }
  return <div className="mt-3 text-center">
    <button type="button" onClick={() => void load()} disabled={pending} aria-busy={pending}
      className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:cursor-wait disabled:opacity-60">
      {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}{label}
    </button>
    {error ? <p role="alert" className="mt-2 text-xs font-bold text-rose-600">{error}</p> : null}
  </div>;
}
