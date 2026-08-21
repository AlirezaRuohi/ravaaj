import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (user?.passwordCredential?.mustChangePassword) redirect("/auth/password/change");
  return <>{children}</>;
}
