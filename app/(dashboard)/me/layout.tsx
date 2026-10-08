import type { ReactNode } from "react";
import { DashboardToastHost } from "@/components/dashboard/DashboardToast";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default function MeLayout({ children }: { children: ReactNode }) {
  return <DashboardShell><DashboardToastHost />{children}</DashboardShell>;
}
