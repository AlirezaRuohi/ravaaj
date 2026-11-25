ALTER TABLE "products" ADD COLUMN "submissionKey" TEXT, ADD COLUMN "submissionPayloadHash" TEXT;
ALTER TABLE "campaigns" ADD COLUMN "submissionKey" TEXT, ADD COLUMN "submissionPayloadHash" TEXT;
ALTER TABLE "service_requests" ADD COLUMN "submissionKey" TEXT, ADD COLUMN "submissionPayloadHash" TEXT;

CREATE UNIQUE INDEX "products_submissionKey_key" ON "products"("submissionKey");
CREATE UNIQUE INDEX "campaigns_submissionKey_key" ON "campaigns"("submissionKey");
CREATE UNIQUE INDEX "service_requests_submissionKey_key" ON "service_requests"("submissionKey");
