"use client";

import { useRef, useState } from "react";
import type { DraftPublicationChoice } from "@/lib/products/draft-publication";

export default function PublicationConsentActions({ slug, requestId, initialState }: {
  slug: string;
  requestId: string;
  initialState: "pending" | DraftPublicationChoice;
}) {
  const [state, setState] = useState(initialState);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);

  async function respond(choice: DraftPublicationChoice) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/me/products/" + encodeURIComponent(slug) + "/publication-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, choice }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.ok !== true) throw new Error(data?.message || "ثبت پاسخ انجام نشد.");
      setState(choice);
    } catch (error) {
      setError(error instanceof Error ? error.message : "ثبت پاسخ انجام نشد.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (state !== "pending") return (
    <p role="status" className="rounded-xl bg-violet-50 p-3 text-sm font-bold text-violet-900">
      {state === "allowed" ? "اجازهٔ انتشار ثبت شد. تیم رواج می‌تواند همین نسخه را منتشر کند." : "پاسخت ثبت شد و این نسخه برای انتشار مجاز نیست."}
    </p>
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => void respond("allowed")} className="cursor-pointer rounded-xl bg-violet-700 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">اجازه می‌دهم</button>
        <button type="button" disabled={busy} onClick={() => void respond("declined")} className="cursor-pointer rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">اجازه نمی‌دهم</button>
      </div>
      {error ? <p role="alert" className="text-sm font-bold text-rose-700">{error}</p> : null}
    </div>
  );
}
