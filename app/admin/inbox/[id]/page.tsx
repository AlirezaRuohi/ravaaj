import type { Metadata } from "next";
import { InboxDetailClient } from "../../_components/InboxDetailClient";

export const metadata: Metadata = {
  title: "جزئیات پیام | صندوق پیام‌های رواج",
};

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <InboxDetailClient id={id} />;
}
