import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import "./admin.css";
import "./system-status.css";
import { AdminShell } from "./_components/AdminShell";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { adminLoginPath } from "@/lib/auth/admin-entry-path";
import { allowedAdminSlugs, canAccessAdminRoute, hasPermission } from "@/lib/auth/admin-rbac";

const BLOG_READ_PERMISSIONS = ["products.view", "growth.manage", "reports.view"];

function adminSlugFromPath(pathname: string) {
  const clean = pathname.split("?")[0] ?? "";
  const parts = clean.split("/").filter(Boolean);
  if (parts[0] !== "admin") return undefined;
  return parts[1];
}

function allowedSlugsWithBlog(session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) {
  const slugs = allowedAdminSlugs(session);
  if (hasPermission(session, BLOG_READ_PERMISSIONS) && !slugs.includes("blog")) slugs.push("blog");
  return slugs;
}

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";

  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) {
    redirect(adminLoginPath());
  }

  const allowedSlugs = allowedSlugsWithBlog(session);
  const slug = adminSlugFromPath(pathname);
  if (slug === "account") {
    return <AdminShell admin={{ name: session.name, email: session.email, role: session.role }} allowedSlugs={allowedSlugs}>{children}</AdminShell>;
  }
  if (session.mustChangePassword) {
    redirect("/admin/account?firstLogin=1");
  }
  if (slug === "blog") {
    if (!hasPermission(session, BLOG_READ_PERMISSIONS)) redirect("/403");
  } else if (slug && !canAccessAdminRoute(session, slug, "read")) {
    redirect("/403");
  }

  return <AdminShell admin={{ name: session.name, email: session.email, role: session.role }} allowedSlugs={allowedSlugs}>{children}</AdminShell>;
}
