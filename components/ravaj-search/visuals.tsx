"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { useState } from "react";
import { Box, Check, Code2, Grid3X3, LayoutGrid, MessageCircle } from "lucide-react";
import type { RavajSearchItem } from "./types";

export function VisualIcon({
  type,
  bright = false,
}: {
  type: RavajSearchItem["visual"]["icon"];
  bright?: boolean;
}) {
  const white = bright ? "text-white" : "text-violet-700";
  if (type === "check")
    return <Check className={`h-11 w-11 ${white}`} strokeWidth={3.2} />;
  if (type === "code") return <Code2 className={`h-10 w-10 ${white}`} />;
  if (type === "box") return <Box className={`h-10 w-10 ${white}`} />;
  if (type === "grid") return <Grid3X3 className={`h-10 w-10 ${white}`} />;
  if (type === "rhino") return <span className="text-4xl">🦏</span>;
  if (type === "chat")
    return <MessageCircle className={`h-11 w-11 ${white}`} />;
  return <LayoutGrid className={`h-10 w-10 ${white}`} />;
}

export function SearchBannerGraphic({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <RuntimeImage
        src={src}
        alt="تصویر سه‌بعدی جستجو در رواج"
        onError={() => setFailed(true)}
        className="h-[155px] w-[220px] object-contain drop-shadow-[0_24px_48px_rgba(109,40,217,0.20)] sm:h-[210px] sm:w-[300px] md:h-[270px] md:w-[390px] lg:h-[295px] lg:w-[430px]"
      />
    );
  }

  return (
    <div
      className="relative h-[155px] w-[220px] scale-[0.78] sm:h-[210px] sm:w-[300px] sm:scale-100 md:h-[270px] md:w-[390px] lg:h-[295px] lg:w-[430px]"
      aria-hidden="true"
    >
      <div className="absolute left-[78px] top-4 h-36 w-36 rounded-full border-[24px] border-violet-700 bg-white shadow-[inset_0_10px_24px_rgba(255,255,255,0.75),0_28px_60px_rgba(109,40,217,0.26)] md:left-[112px] md:h-44 md:w-44 md:border-[30px] lg:left-[120px] lg:h-48 lg:w-48" />
      <div className="absolute left-[198px] top-[126px] h-28 w-14 rotate-[-42deg] rounded-full bg-gradient-to-b from-violet-600 to-violet-800 shadow-[0_22px_40px_rgba(109,40,217,0.30)] md:left-[248px] md:top-[156px] md:h-32 md:w-16 lg:left-[264px] lg:top-[170px]" />
      <div className="absolute bottom-7 left-8 h-16 w-20 rotate-[-14deg] rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_24px_38px_rgba(245,158,11,0.26)] md:bottom-8 md:left-14 md:h-20 md:w-24" />
      <div className="absolute right-8 top-14 rounded-[1.35rem] bg-pink-100/95 px-6 py-4 shadow-[0_22px_45px_rgba(190,24,93,0.10)] md:right-16">
        <span className="text-3xl leading-none text-violet-700">•••</span>
      </div>
      <span className="absolute left-2 top-24 h-7 w-7 rounded-full bg-violet-700 shadow-lg" />
      <span className="absolute bottom-20 right-3 h-5 w-5 rounded-full bg-amber-400 shadow-lg" />
      <span className="absolute bottom-8 left-52 h-5 w-5 rounded-full bg-violet-700 shadow-lg" />
    </div>
  );
}