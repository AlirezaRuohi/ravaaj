import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "./AdminLoginForm";
import { getAdminSession } from "@/lib/auth/admin-auth";

export const metadata: Metadata = {
  title: "ورود به پنل مدیریت | رواج",
  description: "صفحه ورود به پنل مدیریت",
  robots: {
    index: false,
    follow: false,
    noarchive: true,
    nosnippet: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default async function AdminEntryPage() {
  const session = await getAdminSession({ allowPasswordChange: true });
  if (session) redirect(session.mustChangePassword ? "/admin/account?firstLogin=1" : "/admin");

  return <AdminLoginForm />;
}
