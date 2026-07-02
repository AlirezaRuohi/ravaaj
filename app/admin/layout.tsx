import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./admin.css";
import { AdminShell } from "./_components/AdminShell";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { allowedAdminSlugs, canAccessAdminRoute } from "@/lib/auth/admin-rbac";

function adminSlugFromPath(pathname: string) {
  const clean = pathname.split("?")[0] ?? "";
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] !== "admin") return undefined;
  return parts[1];
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";

  // The login page lives under /admin but must not be guarded or wrapped in the
  // admin chrome (otherwise it would redirect-loop on itself).
  if (pathname.includes("/admin/login")) {
    return <>{children}</>;
  }

  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const slug = adminSlugFromPath(pathname);
  if (slug && !canAccessAdminRoute(session, slug, "read")) {
    redirect("/403");
  }

  return <AdminShell admin={{ name: session.name, email: session.email, role: session.role }} allowedSlugs={allowedAdminSlugs(session)}>{children}</AdminShell>;
}
