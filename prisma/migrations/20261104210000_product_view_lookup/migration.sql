-- Keep page-view retries cheap without imposing uniqueness on historical analytics rows.
CREATE INDEX IF NOT EXISTS "product_analytics_events_unique_view_lookup_idx"
ON "product_analytics_events" ("productId", "pageViewId")
WHERE "eventType" = 'view_product' AND "pageViewId" IS NOT NULL;
