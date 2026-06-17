import type { ReactNode } from "react";
import "./admin.css";
import { AdminShell } from "./_components/AdminShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
