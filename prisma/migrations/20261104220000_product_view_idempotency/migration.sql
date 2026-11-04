-- Preserve historical analytics rows while enforcing unique receipts for new pageviews.
CREATE TABLE IF NOT EXISTS "product_analytics_view_receipts" (
  "productId" TEXT NOT NULL,
  "pageViewId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_view_receipts_pkey" PRIMARY KEY ("productId", "pageViewId"),
  CONSTRAINT "product_analytics_view_receipts_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "product_analytics_view_receipts_createdAt_idx"
  ON "product_analytics_view_receipts" ("createdAt");

CREATE TABLE IF NOT EXISTS "product_analytics_view_cutovers" (
  "productId" TEXT NOT NULL,
  "baselineCount" INTEGER NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_analytics_view_cutovers_pkey" PRIMARY KEY ("productId"),
  CONSTRAINT "product_analytics_view_cutovers_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
