import type { ReactNode } from "react";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";

export default function PeopleLayout({ children }: { children: ReactNode }) {
  return (
    <section dir="rtl" className="min-h-screen bg-[#fbf9ff] text-slate-950 antialiased">
      <RavajHeader />
      {children}
      <RavajFooter />
    </section>
  );
}
