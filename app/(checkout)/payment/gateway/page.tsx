import type { Metadata } from "next";
import { Suspense } from "react";
import GatewayClient from "./GatewayClient";

export const metadata: Metadata = {
  title: "درگاه پرداخت آزمایشی | رواج",
  description: "درگاه پرداخت آزمایشی رواج",
  robots: { index: false, follow: false, nocache: true },
};

export default function GatewayPage() {
  return (
    <Suspense fallback={null}>
      <GatewayClient />
    </Suspense>
  );
}
