import type { Metadata } from "next";
import { ServiceManagementClient } from "../_components/ServiceManagementClient";

export const metadata: Metadata = { title: "مدیریت خدمات | رواج" };

export default function ServicesManagementPage() {
  return <ServiceManagementClient />;
}
