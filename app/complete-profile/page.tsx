import { redirect } from "next/navigation";
import AuthFlowClient from "@/components/auth/AuthFlowClient";
import { getCurrentUser } from "@/lib/auth/session";

export default async function CompleteProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (user.profileCompleted) redirect("/me");
  return <AuthFlowClient initialStep="profile" initialProfile={{ name: user.name, username: user.username, role: user.role }} />;
}
