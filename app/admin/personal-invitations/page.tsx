import { redirect } from "next/navigation";

export default function AdminPersonalInvitationsPage() {
  redirect("/admin/referral-links?view=personal");
}
