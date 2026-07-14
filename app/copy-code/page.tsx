import type { Metadata } from "next";
import { CopyCodeClient } from "./CopyCodeClient";

export const metadata: Metadata = {
  title: "کپی کد | رواج",
  robots: { index: false, follow: false },
};

export default function CopyCodePage() {
  return <CopyCodeClient />;
}
