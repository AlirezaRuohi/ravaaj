import type { Metadata } from "next";
import PasswordRecoveryClient from "./PasswordRecoveryClient";

export const metadata: Metadata = {
  title: "بازیابی رمز عبور | رواج",
  description: "بازیابی رمز عبور حساب کاربری رواج.",
  robots: { index: false, follow: false },
};

export default function PasswordRecoveryPage() {
  return <PasswordRecoveryClient />;
}
