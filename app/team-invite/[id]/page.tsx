import type { Metadata } from "next";
import CollaborationInviteClient from "./CollaborationInviteClient";

export const metadata: Metadata = {
  title: "دعوت همکاری | رواج",
  description: "بررسی و پاسخ به دعوت همکاری در رواج",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function CollaborationInvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CollaborationInviteClient inviteId={id} />;
}
