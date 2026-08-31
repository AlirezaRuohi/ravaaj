-- Weekly Discovery only scans the current and previous Tehran week. BRIN is a
-- compact fit for append-mostly timestamped activity tables: it keeps range
-- scans cheap without adding the write/storage cost of large covering B-trees.
CREATE INDEX IF NOT EXISTS "analytics_events_createdAt_brin_idx"
  ON "analytics_events" USING BRIN ("createdAt");

CREATE INDEX IF NOT EXISTS "entity_interactions_createdAt_brin_idx"
  ON "entity_interactions" USING BRIN ("createdAt");

CREATE INDEX IF NOT EXISTS "reactions_createdAt_brin_idx"
  ON "reactions" USING BRIN ("createdAt");

CREATE INDEX IF NOT EXISTS "discussions_createdAt_brin_idx"
  ON "discussions" USING BRIN ("createdAt");

CREATE INDEX IF NOT EXISTS "campaign_orders_createdAt_brin_idx"
  ON "campaign_orders" USING BRIN ("createdAt");
