import type { Metadata } from "next";
import CardTransferClient from "./CardTransferClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "کارت‌به‌کارت و ثبت رسید | رواج",
  robots: { index: false, follow: false, nocache: true },
};

export default async function CardTransferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CardTransferClient id={id} />;
}
