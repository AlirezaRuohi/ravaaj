-- AlterTable
ALTER TABLE "discussions" ADD COLUMN     "campaignId" TEXT,
ALTER COLUMN "productId" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "discussions_campaignId_idx" ON "discussions"("campaignId");

-- AddForeignKey
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;
