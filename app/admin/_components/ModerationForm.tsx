"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "./AdminPrimitives";

export function ModerationForm({
  endpoint, method, label, fieldLabel, details, payload,
}: {
  endpoint: string;
  method: "DELETE" | "PATCH";
  label: string;
  fieldLabel: string;
  details?: string;
  payload?: Record<string, string>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const reason = String(new FormData(event.currentTarget).get("reason") ?? "").trim();
    if (reason.length < 3) {
      setError("حداقل سه نویسه وارد کن.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, reason }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(typeof body?.message === "string" ? body.message : "ثبت عملیات انجام نشد.");
        return;
      }
      setOpen(false);
      router.refresh();
    } catch {
      setError("ارتباط برقرار نشد. دوباره تلاش کن.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{label}</Button>;
  }
  return (
    <form onSubmit={submit} className="max-w-full space-y-2 rounded-xl border border-slate-200 p-3">
      {details ? <p className="text-xs text-slate-600">{details}</p> : null}
      <label className="block space-y-1 text-xs font-bold text-slate-700">
        <span>{fieldLabel}</span>
        <textarea autoFocus name="reason" required minLength={3} maxLength={500} rows={2} className="admin-input w-full"/>
      </label>
      {error ? <p role="alert" className="text-xs text-rose-700">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant={method === "DELETE" ? "danger" : "primary"} type="submit" size="sm" disabled={busy}>
          {busy ? "در حال ثبت…" : "تأیید"}
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => { setOpen(false); setError(""); }}>
          انصراف
        </Button>
      </div>
    </form>
  );
}
