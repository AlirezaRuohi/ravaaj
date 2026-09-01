"use client";

import Link from "next/link";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { CheckCircle2, Clock3, Loader2, ShieldCheck, UsersRound, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type InviteView = {
  id: string;
  status: string;
  expiresAt: string;
  workspace: { displayName: string; slug: string };
  collaborator: { displayName: string; publicTitle: string; publicBio: string | null; avatarUrl: string | null };
  requestsWorkspaceAccess: boolean;
};

type Props = { inviteId: string };

function readMagicToken() {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const token = params.get("token")?.trim() ?? "";
  if (token) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  return token;
}

export default function CollaborationInviteClient({ inviteId }: Props) {
  const tokenRef = useRef("");
  const [invite, setInvite] = useState<InviteView | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"accepted" | "declined" | null>(null);

  const call = useCallback(async (action: "inspect" | "accept" | "decline") => {
    const response = await fetch(`/api/team-invites/${encodeURIComponent(inviteId)}`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, token: tokenRef.current || undefined }),
    });
    const data = await response.json().catch(() => ({})) as { invite?: InviteView; message?: string; code?: string };
    if (!response.ok) throw new Error(data.message || "دعوت در دسترس نیست.");
    return data;
  }, [inviteId]);

  useEffect(() => {
    tokenRef.current = readMagicToken();
    const cancel = scheduleEffectTask(async () => {
      try {
        const data = await call("inspect");
        setInvite(data.invite ?? null);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "دعوت در دسترس نیست.");
      } finally {
        setLoading(false);
      }
    });
    return cancel;
  }, [call]);

  async function respond(action: "accept" | "decline") {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await call(action);
      setDone(action === "accept" ? "accepted" : "declined");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "ثبت پاسخ ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-[70vh] bg-[#fbfaff] px-4 pb-20 pt-28 text-right sm:px-6">
      <div className="mx-auto w-full max-w-[720px]">
        <div className="rounded-[30px] border border-violet-100 bg-white p-5 shadow-[0_24px_70px_rgba(76,29,149,.08)] sm:p-8">
          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm font-black text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-violet-600" /> در حال بررسی دعوت...
            </div>
          ) : done ? (
            <div className="py-10 text-center">
              {done === "accepted" ? <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" /> : <XCircle className="mx-auto h-12 w-12 text-slate-400" />}
              <h1 className="mt-5 text-2xl font-black text-slate-950">{done === "accepted" ? "دعوت همکاری پذیرفته شد" : "دعوت همکاری رد شد"}</h1>
              <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">
                {done === "accepted" ? "حضور تو در تیم با رضایت خودت ثبت شد." : "پاسخ تو ثبت شد و این دعوت دیگر قابل استفاده نیست."}
              </p>
              <Link href={done === "accepted" ? "/me/workspaces" : "/"} className="mt-7 inline-flex h-11 items-center rounded-xl bg-violet-600 px-5 text-xs font-black text-white no-underline hover:bg-violet-700">
                {done === "accepted" ? "رفتن به حساب من" : "بازگشت به رواج"}
              </Link>
            </div>
          ) : error || !invite ? (
            <div className="py-10 text-center">
              <ShieldCheck className="mx-auto h-12 w-12 text-violet-500" />
              <h1 className="mt-5 text-xl font-black text-slate-950">این دعوت قابل تأیید نیست</h1>
              <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">{error || "دعوت منقضی شده یا برای حساب دیگری صادر شده است."}</p>
              <Link href={`/auth2?next=${encodeURIComponent(`/team-invite/${inviteId}`)}`} className="mt-7 inline-flex h-11 items-center rounded-xl border border-violet-200 px-5 text-xs font-black text-violet-700 no-underline hover:bg-violet-50">ورود به حساب درست</Link>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><UsersRound className="h-6 w-6" /></div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-violet-600">دعوت همکاری در رواج</p>
                  <h1 className="mt-1.5 text-2xl font-black text-slate-950">{invite.workspace.displayName}</h1>
                  <p className="mt-2 text-sm font-bold leading-7 text-slate-500">پیش از اضافه‌شدن به صفحه تیم، تأیید خودت الزامی است.</p>
                </div>
              </div>

              <div className="mt-7 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  {invite.collaborator.avatarUrl ? <RuntimeImage src={invite.collaborator.avatarUrl} alt="" width={48} height={48} className="h-12 w-12 rounded-2xl object-cover" /> : <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-lg font-black text-violet-700">{invite.collaborator.displayName.slice(0, 1)}</div>}
                  <div>
                    <p className="font-black text-slate-900">{invite.collaborator.displayName}</p>
                    <p className="mt-0.5 text-xs font-bold text-slate-500">{invite.collaborator.publicTitle}</p>
                  </div>
                </div>
                {invite.collaborator.publicBio ? <p className="mt-4 text-xs font-bold leading-6 text-slate-600">{invite.collaborator.publicBio}</p> : null}
              </div>

              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-violet-700"><ShieldCheck className="h-3.5 w-3.5" /> نمایش عمومی فقط بعد از تأیید تو</span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5"><Clock3 className="h-3.5 w-3.5" /> اعتبار دعوت تا {new Date(invite.expiresAt).toLocaleDateString("fa-IR")}</span>
                {invite.requestsWorkspaceAccess ? <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700">این دعوت شامل دسترسی داخلی Workspace هم هست</span> : null}
              </div>

              {error ? <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">{error}</div> : null}

              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <button type="button" disabled={saving} onClick={() => void respond("accept")} className="h-12 cursor-pointer rounded-xl bg-violet-600 text-sm font-black text-white transition hover:bg-violet-700 disabled:cursor-wait disabled:opacity-60">{saving ? "در حال ثبت..." : "پذیرفتن دعوت"}</button>
                <button type="button" disabled={saving} onClick={() => void respond("decline")} className="h-12 cursor-pointer rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-600 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60">رد دعوت</button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
