"use client";

import Link from "next/link";
import { CheckCircle2, Clock3, KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type Role = "admin" | "content" | "finance";

type InviteView = {
  id: string;
  workspaceName: string;
  role: Role;
  expiresAt: string;
};

const ROLE_COPY: Record<Role, { label: string; description: string }> = {
  content: { label: "مدیریت محتوا", description: "مدیریت محتوای متعلق به همین هویت." },
  finance: { label: "امور مالی", description: "دسترسی به امور مالی مجاز همین هویت." },
  admin: { label: "مدیر", description: "مدیریت محتوا، امور مالی و اعضا طبق قواعد موجود." },
};

function storageKey(inviteId: string) {
  return `rawag:access-invite:${inviteId}`;
}

function readAndPersistToken(inviteId: string) {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const fromHash = params.get("token")?.trim() ?? "";
  if (fromHash) {
    sessionStorage.setItem(storageKey(inviteId), fromHash);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return fromHash;
  }
  return sessionStorage.getItem(storageKey(inviteId))?.trim() ?? "";
}

export default function AccessInviteClient({ inviteId }: { inviteId: string }) {
  const tokenRef = useRef("");
  const [invite, setInvite] = useState<InviteView | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState<{ workspaceId: string; workspaceName: string } | null>(null);

  const inspect = useCallback(async () => {
    const response = await fetch(`/api/access-invites/${encodeURIComponent(inviteId)}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: tokenRef.current }),
    });
    const data = await response.json().catch(() => ({})) as { invite?: InviteView; message?: string };
    if (!response.ok || !data.invite) throw new Error(data.message || "دعوت در دسترس نیست.");
    return data.invite;
  }, [inviteId]);

  useEffect(() => {
    tokenRef.current = readAndPersistToken(inviteId);
    const cancel = scheduleEffectTask(async () => {
      if (!tokenRef.current) {
        setError("لینک دعوت کامل نیست. لینک اصلی ارسال‌شده را باز کن.");
        setLoading(false);
        return;
      }
      try {
        setInvite(await inspect());
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "دعوت در دسترس نیست.");
      } finally {
        setLoading(false);
      }
    });
    return cancel;
  }, [inspect, inviteId]);

  async function accept() {
    if (saving || !tokenRef.current) return;
    setSaving(true);
    setError("");
    setNeedsLogin(false);
    try {
      const response = await fetch("/api/me/workspaces/invites", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: tokenRef.current }),
      });
      const data = await response.json().catch(() => ({})) as {
        ok?: boolean;
        workspaceId?: string;
        workspaceName?: string;
        message?: string;
      };
      if (response.status === 401) {
        setNeedsLogin(true);
        throw new Error("برای پذیرش دعوت، با همان ایمیل یا شماره‌ای که دعوت برای آن ارسال شده وارد رواج شو.");
      }
      if (!response.ok || !data.ok || !data.workspaceId) {
        throw new Error(data.message || "پذیرش دعوت ناموفق بود.");
      }
      sessionStorage.removeItem(storageKey(inviteId));
      setAccepted({
        workspaceId: data.workspaceId,
        workspaceName: data.workspaceName || invite?.workspaceName || "هویت",
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "پذیرش دعوت ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  const role = invite ? ROLE_COPY[invite.role] : null;
  const nextPath = `/access-invite/${encodeURIComponent(inviteId)}`;

  return (
    <main dir="rtl" className="min-h-[70vh] bg-[#fbfaff] px-4 pb-20 pt-28 text-right sm:px-6">
      <div className="mx-auto w-full max-w-[680px]">
        <section className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-[0_24px_70px_rgba(76,29,149,.08)] sm:p-8" aria-live="polite">
          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm font-black text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600 motion-reduce:animate-none" aria-hidden="true" />
              در حال بررسی دعوت…
            </div>
          ) : accepted ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
              <h1 className="mt-5 text-2xl font-black text-slate-950">دسترسی فعال شد</h1>
              <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">
                دعوت <strong>{accepted.workspaceName}</strong> پذیرفته شد. از این پس دسترسی تو فقط طبق نقش تعیین‌شده برای همین هویت اعمال می‌شود.
              </p>
              <Link
                href={`/me/workspaces?view=identity&workspace=${encodeURIComponent(accepted.workspaceId)}#access-members`}
                className="mt-7 inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-violet-700 px-5 text-xs font-black text-white no-underline transition-colors duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
              >
                رفتن به هویت
              </Link>
            </div>
          ) : error && !invite ? (
            <div className="py-8 text-center">
              <ShieldCheck className="mx-auto h-12 w-12 text-violet-500" aria-hidden="true" />
              <h1 className="mt-5 text-xl font-black text-slate-950">این دعوت قابل استفاده نیست</h1>
              <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">{error}</p>
            </div>
          ) : invite && role ? (
            <>
              <div className="flex items-start gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                  <KeyRound className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-violet-600">دعوت دسترسی در رواج</p>
                  <h1 className="mt-1.5 break-words text-2xl font-black text-slate-950">{invite.workspaceName}</h1>
                  <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
                    این دعوت فقط مجوز داخلی مدیریت همین هویت است و تو را خودکار در صفحه عمومی مجموعه نمایش نمی‌دهد.
                  </p>
                </div>
              </div>

              <div className="mt-6 rounded-[22px] border border-violet-100 bg-violet-50/50 p-4">
                <strong className="text-sm font-black text-slate-900">{role.label}</strong>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-600">{role.description}</p>
              </div>

              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-2 text-[11px] font-bold text-slate-600">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                اعتبار دعوت تا {new Date(invite.expiresAt).toLocaleDateString("fa-IR")}
              </div>

              {error ? <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700" role="alert">{error}</div> : null}

              <button
                type="button"
                disabled={saving}
                onClick={() => void accept()}
                className="mt-7 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 text-sm font-black text-white transition-colors duration-150 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
                پذیرش دسترسی با حساب خودم
              </button>

              {needsLogin ? (
                <Link
                  href={`/auth?next=${encodeURIComponent(nextPath)}`}
                  className="mt-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-violet-200 px-5 text-xs font-black text-violet-700 no-underline transition-colors duration-150 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
                >
                  ورود یا ساخت حساب
                </Link>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </main>
  );
}
