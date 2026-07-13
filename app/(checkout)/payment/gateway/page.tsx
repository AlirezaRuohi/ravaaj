import type { Metadata } from "next";
import { Suspense } from "react";
import GatewayClient from "./GatewayClient";

export const metadata: Metadata = {
  title: "انتخاب درگاه پرداخت | رواج",
  description: "انتخاب درگاه‌های فعال و مجاز حساب کاربری در رواج",
  robots: { index: false, follow: false, nocache: true },
};

export default function GatewayPage() {
  return (
    <Suspense fallback={null}>
      <GatewayClient />
    </Suspense>
  );
}
