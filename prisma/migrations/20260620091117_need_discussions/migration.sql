-- AlterTable
ALTER TABLE "discussions" ADD COLUMN     "needId" TEXT;

-- CreateIndex
CREATE INDEX "discussions_needId_idx" ON "discussions"("needId");

-- AddForeignKey
ALTER TABLE "discussions" ADD CONSTRAINT "discussions_needId_fkey" FOREIGN KEY ("needId") REFERENCES "needs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
