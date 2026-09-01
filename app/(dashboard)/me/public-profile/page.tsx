import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import PublicProfileEditorClient from "./PublicProfileEditorClient";

export const metadata = { title: "پروفایل عمومی من | رواج" };
export const dynamic = "force-dynamic";

export default async function PublicProfileEditorPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?next=/me/public-profile");
  return <PublicProfileEditorClient />;
}
