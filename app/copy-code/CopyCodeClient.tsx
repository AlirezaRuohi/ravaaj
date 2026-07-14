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
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#f7f7fb] px-4 py-8">
      <section className="w-full max-w-[360px] rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-[0_18px_60px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-center gap-2.5">
          <Image
            src="/icons/ravaj.svg"
            alt="رواج"
            width={38}
            height={38}
            unoptimized
            className="h-[38px] w-[38px]"
          />
          <span className="text-sm font-black text-slate-900">رواج</span>
        </div>

        <div className="mt-5 text-center">
          <h1 className="text-[17px] font-black text-slate-950">کد تأیید</h1>
          <p className="mt-1.5 text-xs font-bold leading-6 text-slate-400">
            کد را کپی کن و به صفحه قبلی برگرد.
          </p>
        </div>

        {code ? (
          <>
            <button
              type="button"
              onClick={copyCode}
              dir="ltr"
              className="mt-5 flex h-16 w-full items-center justify-center rounded-[16px] border border-violet-100 bg-violet-50/60 pl-[0.45em] text-[28px] font-black tracking-[0.45em] text-violet-700 transition hover:border-violet-200 hover:bg-violet-50"
              aria-label="کپی کد تأیید"
            >
              {code}
            </button>

            <button
              type="button"
              onClick={copyCode}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-violet-700 px-4 text-sm font-black text-white shadow-sm transition hover:bg-violet-800"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "کپی شد" : "کپی کد"}
            </button>

            {copyFailed ? (
              <p className="mt-3 text-center text-[11px] font-bold leading-5 text-rose-500">
                کپی خودکار انجام نشد؛ روی خود کد نگه‌دار و آن را دستی کپی کن.
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-5 rounded-[14px] bg-slate-50 px-4 py-3 text-center text-xs font-bold leading-6 text-slate-500">
            کد معتبری در این لینک پیدا نشد.
          </p>
        )}
      </section>
    </main>
  );
}
