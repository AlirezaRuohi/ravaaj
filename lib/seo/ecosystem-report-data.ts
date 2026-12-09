import { cache } from "react";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { INDEXABLE_DIGITAL_PRODUCT_FILTER } from "./digital-products";
import { buildEcosystemReport, REPORT_ROW_LIMIT, type EcosystemReport } from "./ecosystem-report";

const publicStatuses = [ReviewStatus.approved, ReviewStatus.published];
// Request-only memo. Never publish private records, fake zeros, or a truncated total.
export const getEcosystemReport = cache(async (): Promise<EcosystemReport | null> => {
  try {
    const [products, needs] = await prisma.$transaction([
      prisma.product.findMany({
        where: { status: { in: publicStatuses }, AND: [INDEXABLE_DIGITAL_PRODUCT_FILTER] },
        select: { slug: true, title: true, status: true, category: true, kind: true, description: true, tagline: true, metadata: true, publishedAt: true },
        orderBy: { id: "asc" }, take: REPORT_ROW_LIMIT + 1,
      }),
      prisma.need.findMany({
        where: { status: { in: publicStatuses }, contentKind: "need" },
        select: { slug: true, title: true, status: true, category: true, contentKind: true, metadata: true, publishedAt: true },
        orderBy: { id: "asc" }, take: REPORT_ROW_LIMIT + 1,
      }),
    ], { isolationLevel: "RepeatableRead" });
    return buildEcosystemReport(products, needs, new Date());
  } catch {
    console.error("[seo:ecosystem-report] public aggregate unavailable");
    return null;
  }
});
