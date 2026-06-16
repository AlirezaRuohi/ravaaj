import { notFound } from "next/navigation";
import AdminWorkspace from "../../_components/AdminWorkspace";
import { adminSections } from "../../_data/admin-template-data";
import type { AdminSection } from "../../_lib/admin-types";

export default async function AdminRecordPage({ params }: { params: Promise<{ section: string; recordId: string }> }) {
  const { section, recordId } = await params;
  if (!adminSections.some((item) => item.id === section)) notFound();
  return <AdminWorkspace section={section as AdminSection} recordId={decodeURIComponent(recordId)} />;
}
