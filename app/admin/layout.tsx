import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./admin.css";
import "./system-status.css";
import { AdminShell } from "./_components/AdminShell";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isBackupOwner } from "@/lib/admin/backup-access";
import { adminLoginPath } from "@/lib/auth/admin-entry-path";
import { allowedAdminSlugs, canAccessAdminRoute, hasPermission } from "@/lib/auth/admin-rbac";

function adminSlugFromPath(pathname: string) {
  const clean = pathname.split("?")[0] ?? "";
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] !== "admin") return undefined;
  return parts[1];
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";

  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) {
    redirect(adminLoginPath());
  }

  const allowedSlugs = session.mustChangePassword ? [] : allowedAdminSlugs(session);
  if (isBackupOwner(session)) allowedSlugs.push("backups");
  const slug = adminSlugFromPath(pathname);
  if (slug === "account") {
    return <AdminShell admin={{ name: session.name, email: session.email, role: session.role }} allowedSlugs={allowedSlugs}>{children}</AdminShell>;
  }
  if (session.mustChangePassword) {
    redirect("/admin/account?firstLogin=1");
  }
  if (slug === "backups") {
    if (!isBackupOwner(session)) redirect("/403");
  } else if (slug === "referral-links" || slug === "personal-invitations") {
    if (!hasPermission(session, ["growth.manage", "users.view", "promotions.manage"])) redirect("/403");
  } else if (slug && !canAccessAdminRoute(session, slug, "read")) {
    redirect("/403");
  }

  return <AdminShell admin={{ name: session.name, email: session.email, role: session.role }} allowedSlugs={allowedSlugs}>{children}</AdminShell>;
}
