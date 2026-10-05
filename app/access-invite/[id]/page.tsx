import type { Metadata } from "next";
import AccessInviteClient from "./AccessInviteClient";

export const metadata: Metadata = {
  title: "دعوت دسترسی | رواج",
  description: "بررسی و پذیرش دعوت دسترسی به یک هویت در رواج",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function AccessInvitePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AccessInviteClient inviteId={id} />;
}
