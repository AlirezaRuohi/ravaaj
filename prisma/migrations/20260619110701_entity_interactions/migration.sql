-- CreateTable
CREATE TABLE "entity_interactions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "entity_interactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "entity_interactions_entityType_slug_type_idx" ON "entity_interactions"("entityType", "slug", "type");

-- CreateIndex
CREATE UNIQUE INDEX "entity_interactions_userId_entityType_slug_type_key" ON "entity_interactions"("userId", "entityType", "slug", "type");

-- AddForeignKey
ALTER TABLE "entity_interactions" ADD CONSTRAINT "entity_interactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
