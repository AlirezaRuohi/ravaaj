-- Remove legacy product notes from metadata JSON. There is no dedicated notes column on Product.
UPDATE "products"
SET "metadata" = "metadata" - 'notes'
WHERE "metadata" IS NOT NULL
  AND jsonb_typeof("metadata") = 'object'
  AND "metadata" ? 'notes';
