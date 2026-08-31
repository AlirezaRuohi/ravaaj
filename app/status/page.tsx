import StatusPageClient from "@/components/status/StatusPageClient";
import { getPublicSystemStatus } from "@/lib/observability/public-system-status";

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const status = await getPublicSystemStatus();
  return <StatusPageClient initialStatus={status} />;
}
