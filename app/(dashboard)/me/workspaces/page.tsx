import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import WorkspaceManagementClient from "./WorkspaceManagementClient";

export const metadata = { title: "حساب‌ها و مجموعه‌ها | رواج" };
export const dynamic = "force-dynamic";

export default async function WorkspaceManagementPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth?next=/me/workspaces");
  return <WorkspaceManagementClient />;
}
