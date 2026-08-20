import type { Metadata } from "next";
import { AdminLoginForm } from "./AdminLoginForm";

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

export default function AdminEntryPage() {
  return <AdminLoginForm />;
}
