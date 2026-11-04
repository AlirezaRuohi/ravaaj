import type { Prisma } from "@prisma/client";

export async function claimProductPageView(
  tx: Prisma.TransactionClient,
  productId: string,
  pageViewId: string,
  eventId: string,
) {
  const rows = await tx.$queryRaw<Array<{ pageViewId: string }>>`
    INSERT INTO "product_analytics_view_receipts" ("productId", "pageViewId", "eventId")
    VALUES (${productId}, ${pageViewId}, ${eventId})
    ON CONFLICT ("productId", "pageViewId") DO NOTHING
    RETURNING "pageViewId"
  `;
  return rows.length === 1;
}

export async function rememberProductViewCutover(
  tx: Prisma.TransactionClient,
  productId: string,
) {
  await tx.$executeRaw`
    INSERT INTO "product_analytics_view_cutovers" ("productId", "baselineCount")
    SELECT "id", "viewCount" FROM "products" WHERE "id" = ${productId}
    ON CONFLICT ("productId") DO NOTHING
  `;
}
