import type { Metadata } from "next";
import { isEmailDeliveryConfigured } from "@/lib/config/email-features";
import PasswordRecoveryClient from "./PasswordRecoveryClient";

export const metadata: Metadata = {
  title: "بازیابی رمز عبور | رواج",
  description: "بازیابی رمز عبور حساب کاربری رواج.",
  robots: { index: false, follow: false },
};

export default function PasswordRecoveryPage() {
  // وقتی ارسال ایمیل تنطیم نشده، تب ایمیل نباید وعده کدی را بدهد که نمی‌رسد.
  return <PasswordRecoveryClient emailEnabled={isEmailDeliveryConfigured()} />;
}
