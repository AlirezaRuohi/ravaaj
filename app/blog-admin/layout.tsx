import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import "../admin/admin.css";
import { BlogAdminShell } from "./_components/BlogAdminShell";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { adminLoginPath } from "@/lib/auth/admin-entry-path";
import { hasPermission } from "@/lib/auth/admin-rbac";

const BLOG_READ_PERMISSIONS = ["products.view", "growth.manage", "reports.view"];

export const metadata: Metadata = {
  title: "مدیریت مجله رواج",
  description: "پنل مستقل مدیریت محتوای مجله رواج",
  robots: { index: false, follow: false },
};

export default async function BlogAdminLayout({ children }: { children: ReactNode }) {
  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) {
    redirect(adminLoginPath());
  }
  if (session.mustChangePassword) {
    redirect("/admin/account?firstLogin=1");
  }
  if (!hasPermission(session, BLOG_READ_PERMISSIONS)) {
    redirect("/403");
  }

  return (
    <BlogAdminShell admin={{ name: session.name, email: session.email, role: session.role }}>
      {children}
    </BlogAdminShell>
  );
}
