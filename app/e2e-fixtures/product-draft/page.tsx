import { notFound } from "next/navigation";
import ProductSubmitForm from "@/components/creator/ProductSubmitForm";

export const dynamic = "force-dynamic";

export default function ProductDraftFixture() {
  if (process.env.NODE_ENV === "production" || process.env.DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED !== "true") notFound();
  return <ProductSubmitForm embedded mode="edit" editingDraft productSlug="fixture-draft" initialVersion="2026-01-01T00:00:00.000Z" />;
}
