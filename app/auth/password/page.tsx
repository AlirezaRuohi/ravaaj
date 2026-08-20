import type { Metadata } from "next";
import PasswordLoginClient from "./PasswordLoginClient";

export const metadata: Metadata = {
  title: "ورود با رمز عبور | رواج",
  description: "ورود به حساب رواج با ایمیل یا موبایل و رمز عبور.",
  robots: { index: false, follow: false },
};

export default function PasswordLoginPage() {
  return <PasswordLoginClient />;
}
