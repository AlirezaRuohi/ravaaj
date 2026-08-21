import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isSuperAdmin } from "@/lib/auth/admin-rbac";
import { AdminManagementClient } from "../_components/AdminManagementClient";

export default async function AdminsPage() {
  const session = await getAdminSession();
  if (!session || !isSuperAdmin(session)) notFound();
  return <AdminManagementClient />;
}
