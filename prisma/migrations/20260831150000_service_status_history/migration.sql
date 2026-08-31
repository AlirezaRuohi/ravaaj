CREATE TABLE "service_status_snapshots" (
    "id" TEXT NOT NULL,
    "bucketStart" TIMESTAMP(3) NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL,
    "overallStatus" TEXT NOT NULL,
    "services" JSONB NOT NULL,
    "responseTimeMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "service_status_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "service_status_snapshots_bucketStart_key"
ON "service_status_snapshots"("bucketStart");

CREATE INDEX "service_status_snapshots_checkedAt_idx"
ON "service_status_snapshots"("checkedAt");
