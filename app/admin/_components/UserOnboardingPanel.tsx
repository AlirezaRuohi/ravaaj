"use client";

import { useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import type { AdminOnboardingResponse } from "@/lib/onboarding/answers";
import { Badge, Button, Card } from "./AdminPrimitives";

type Result = AdminOnboardingResponse | { error: string };

export function UserOnboardingPanel({ userId, formatDate }: {
  userId: string;
  formatDate: (value: string) => string;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/onboarding`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data: Result = await response.json();
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setResult({ error: "دریافت پاسخ‌های فرم آشنایی ممکن نشد." });
      }
    }
    const cancel = scheduleEffectTask(() => void load());
    return () => {
      cancel();
      controller.abort();
    };
  }, [userId, attempt]);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black text-slate-950">پاسخ‌های فرم آشنایی</h2>
        {result && "status" in result && result.status === "completed" && <Badge tone="emerald">تکمیل شده</Badge>}
      </div>
      {!result ? <p className="mt-3 text-sm text-slate-600" role="status">در حال دریافت پاسخ‌ها…</p> :
        "error" in result ? (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-sm text-rose-700" role="alert">{result.error}</p>
            <Button onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>تلاش دوباره</Button>
          </div>
        ) : result.status === "completed" ? (
          <>
            <p className="mt-2 text-xs text-slate-600">آخرین ثبت یا ویرایش <time dateTime={result.updatedAt}>{formatDate(result.updatedAt)}</time></p>
            {result.rows.length ? (
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {result.rows.map((row) => (
                  <div key={row.key} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <dt className="text-xs font-bold text-slate-600">{row.label}</dt>
                    <dd className="mt-1.5 break-words text-sm font-bold leading-7 text-slate-950">{row.values.join("، ")}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="mt-3 text-sm text-slate-600">فرم بدون پاسخ ثبت شده است.</p>}
          </>
        ) : <p className="mt-3 text-sm text-slate-600">{result.status === "draft" ? "کاربر هنوز فرم آشنایی را تکمیل نکرده است." : "کاربر هنوز فرم آشنایی را شروع نکرده است."}</p>}
    </Card>
  );
}
