"use client";

import Image from "next/image";
import { useState } from "react";

export default function InvitationBanner({ priority = false, className = "" }: { priority?: boolean; className?: string }) {
  const [source, setSource] = useState("/images/personal-invitation/banner.webp");

  return (
    <Image
      src={source}
      width={760}
      height={690}
      alt="پاکت دعوت بنفش رواج برای سازندگان محصولات دیجیتال"
      priority={priority}
      unoptimized
      className={className}
      onError={() => setSource("/images/personal-invitation/banner.svg")}
    />
  );
}
