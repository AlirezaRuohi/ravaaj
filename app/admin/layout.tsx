import type { ReactNode } from "react";

export const metadata = {
  title: "ادمین رواج",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
