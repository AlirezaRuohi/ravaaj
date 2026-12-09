import { getEcosystemReport } from "@/lib/seo/ecosystem-report-data";
import { REPORT_PATH, REPORT_TITLE } from "@/lib/seo/ecosystem-report";
import { getPublicSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";
export async function GET() {
  const report = await getEcosystemReport();
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (!report) return Response.json({ error: "report_unavailable" }, { status: 503, headers });
  return Response.json({
    title: REPORT_TITLE, source: getPublicSiteUrl() + REPORT_PATH,
    scope: "Currently public eligible Ravaaj records; not an Iran-wide market census.",
    period: "Three completed Gregorian UTC months of publication dates for currently public records.",
    ...report,
  }, { headers: { ...headers, "Content-Disposition": "attachment; filename=ravaaj-digital-product-report.json" } });
}
