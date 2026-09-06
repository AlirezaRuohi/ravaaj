import { AdminSystemStatusClient } from "../_components/AdminSystemStatusClient";
import { getAdminSystemStatus } from "@/lib/observability/admin-system-status";

export const dynamic = "force-dynamic";

export default async function Page() {
  const initialData = await getAdminSystemStatus();
  return <AdminSystemStatusClient initialData={initialData} />;
}
