"use client";

import Image from "next/image";
import { UserRound } from "lucide-react";
import { useState } from "react";

type TeamPortraitProps = {
  name: string;
  initials: string;
  imageSrc?: string;
  tone: "violet" | "sky";
};

export default function TeamPortrait({ name, initials, imageSrc, tone }: TeamPortraitProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showPhoto = Boolean(imageSrc) && !imageFailed;

  return (
    <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
      {showPhoto && imageSrc ? (
        <Image
          src={imageSrc}
          alt={"عکس " + name}
          fill
          sizes="(max-width: 639px) 92vw, (max-width: 899px) 42vw, (max-width: 1100px) 34vw, 44vw"
          quality={60}
          className="object-cover object-[center_30%]"
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <div
          className={
            "flex h-full w-full flex-col items-center justify-center gap-4 " +
            (tone === "violet"
              ? "bg-gradient-to-br from-violet-50 via-white to-indigo-100 text-violet-700"
              : "bg-gradient-to-br from-sky-50 via-white to-slate-100 text-sky-800")
          }
          role="img"
          aria-label={"نشان جایگزین تصویر " + name}
        >
          <div className="flex h-32 w-32 flex-col items-center justify-center rounded-[2rem] border border-current/10 bg-white/70 shadow-[0_16px_48px_rgba(15,23,42,.06)] transition-transform duration-300 group-hover:scale-105 sm:h-36 sm:w-36">
            <UserRound className="mb-2 h-9 w-9 opacity-45" aria-hidden="true" />
            <strong className="text-3xl font-black tracking-tight sm:text-4xl" aria-hidden="true">
              {initials}
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
