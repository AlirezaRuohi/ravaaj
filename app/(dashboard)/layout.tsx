import { DashboardDataProvider } from "@/lib/dashboard/resource-context";
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser, USER_SESSION_COOKIE } from "@/lib/auth/session";

function dashboardNextPath(pathname: string | null) {
  if (!pathname || !pathname.startsWith("/me") || pathname.startsWith("//")) return "/me";
  return pathname;
}

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    if ((await cookies()).has(USER_SESSION_COOKIE)) redirect("/auth/session-expired");
    const pathname = (await headers()).get("x-pathname");
    redirect(`/auth?next=${encodeURIComponent(dashboardNextPath(pathname))}`);
  }
  if (user.passwordCredential?.mustChangePassword) redirect("/auth/password/change");
  if (!user.profileCompleted) redirect("/complete-profile");
  return <DashboardDataProvider userId={user.id}>{children}</DashboardDataProvider>;
}
