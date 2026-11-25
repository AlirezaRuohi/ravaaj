BEGIN;

CREATE TABLE "product_draft_mutation_receipts" (
  "submissionKey" TEXT PRIMARY KEY,
  "submissionPayloadHash" TEXT NOT NULL,
  "productId" TEXT NOT NULL REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "product_draft_mutation_receipts_productId_idx" ON "product_draft_mutation_receipts"("productId");

ALTER TABLE "product_draft_mutation_receipts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "product_draft_mutation_receipts" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE "product_draft_mutation_receipts" TO service_role;

COMMIT;
