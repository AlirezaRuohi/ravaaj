"use client";

import Image from "next/image";
import { Check, Copy } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const subscribeToFragment = () => () => {};

function readCodeFromFragment() {
  if (typeof window === "undefined") return "";
  try {
    const raw = decodeURIComponent(window.location.hash.replace(/^#(?:code=)?/, "")).trim();
    return /^\d{4,8}$/.test(raw) ? raw : "";
  } catch {
    return "";
  }
}

async function writeToClipboard(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const input = document.createElement("textarea");
  input.value = value;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  document.body.removeChild(input);
  if (!copied) throw new Error("copy-failed");
}

export function CopyCodeClient() {
  const code = useSyncExternalStore(subscribeToFragment, readCodeFromFragment, () => "");
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copyCode = async () => {
    if (!code) return;
    try {
      await writeToClipboard(code);
      setCopied(true);
      setCopyFailed(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-10">
      <section className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Image
          src="/icons/ravaj.svg"
          alt="رواج"
          width={52}
          height={52}
          unoptimized
          className="mx-auto h-[52px] w-[52px]"
        />
        <h1 className="mt-4 text-lg font-black text-slate-900">کپی کد تأیید</h1>

        {code ? (
          <>
            <div dir="ltr" className="mt-5 rounded-xl border border-violet-200 bg-violet-50 px-4 py-4 text-3xl font-black tracking-[0.3em] text-violet-700">
              {code}
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "کپی شد" : "کپی کد"}
            </button>
            <p className="mt-3 text-[11px] font-bold leading-6 text-slate-400">
              بعد از کپی، به صفحه‌ای که کد را درخواست کرده بودی برگرد.
            </p>
            {copyFailed ? (
              <p className="mt-2 text-[11px] font-bold text-rose-600">
                کپی خودکار انجام نشد؛ کد بالا را نگه‌دار و دستی کپی کن.
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm font-bold leading-7 text-slate-500">
            کد معتبر داخل این لینک وجود ندارد.
          </p>
        )}
      </section>
    </main>
  );
}
