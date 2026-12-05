import { ProductAdminClient } from "../../_components/ProductAdminClient";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasEveryPermission, hasPermission } from "@/lib/auth/admin-rbac";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  const session = await getAdminSession();
  const analyticsEnabled = Boolean(
    session && productAnalyticsAdminEnabled() &&
    hasPermission(session, "products.view") && hasPermission(session, "view.analytics.products"),
  );
  return <ProductAdminClient initialId={id} mode="detail" analyticsEnabled={analyticsEnabled}
    canApproveDraft={hasPermission(session, "products.approve")}
    canSeeEngagement={hasEveryPermission(session, ["products.view", "view.audience.products"])} />;
}
