import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Viewport } from "next";
import type { ReactNode } from "react";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light",
  themeColor: "#7c3aed",
};

export default function FaqLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <div
      lang="fa"
      dir="rtl"
      className="w-full bg-white text-slate-950"
    >
      <RavajHeader />

      {children}

      <RavajFooter showCta={false} />
    </div>
  );
}
