-- Keep the preferred address for each user before enforcing one saved address.
WITH ranked_addresses AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "userId"
      ORDER BY "isDefault" DESC, "updatedAt" DESC, "createdAt" DESC, "id" DESC
    ) AS address_rank
  FROM "user_addresses"
)
DELETE FROM "user_addresses" AS address
USING ranked_addresses AS ranked
WHERE address."id" = ranked."id"
  AND ranked.address_rank > 1;

UPDATE "user_addresses"
SET "isDefault" = TRUE
WHERE "isDefault" = FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS "user_addresses_one_per_user"
ON "user_addresses"("userId");
