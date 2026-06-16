import { notFound } from "next/navigation";
import AdminWorkspace from "../_components/AdminWorkspace";
import { adminSections } from "../_data/admin-template-data";
import type { AdminSection } from "../_lib/admin-types";

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!adminSections.some((item) => item.id === section)) notFound();
  return <AdminWorkspace section={section as AdminSection} />;
}
