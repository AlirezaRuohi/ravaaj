import { getAdminSession } from "@/lib/auth/admin-auth";
import { AdminAccountClient } from "../_components/AdminAccountClient";

export default async function AdminAccountPage() {
  const session = await getAdminSession({ allowPasswordChange: true });
  if (!session) return null;
  return <AdminAccountClient admin={session} />;
}
