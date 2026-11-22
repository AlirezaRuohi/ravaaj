CREATE TABLE "service_requests" (
  "id" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "serviceName" TEXT NOT NULL,
  "subcategory" TEXT,
  "name" TEXT NOT NULL,
  "contact" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'new',
  "attachmentPath" TEXT,
  "attachmentName" TEXT,
  "attachmentMime" TEXT,
  "attachmentBytes" INTEGER,
  "preferredStartsAt" TIMESTAMP(3),
  "preferredEndsAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "service_requests_status_createdAt_idx" ON "service_requests"("status", "createdAt");
CREATE INDEX "service_requests_createdAt_idx" ON "service_requests"("createdAt");

CREATE TABLE "service_consultation_slots" (
  "id" TEXT NOT NULL,
  "localDay" TEXT NOT NULL,
  "localTime" TEXT NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "requestId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "service_consultation_slots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "service_consultation_slots_startsAt_key" ON "service_consultation_slots"("startsAt");
CREATE UNIQUE INDEX "service_consultation_slots_requestId_key" ON "service_consultation_slots"("requestId");
CREATE INDEX "service_consultation_slots_active_startsAt_idx" ON "service_consultation_slots"("active", "startsAt");
ALTER TABLE "service_consultation_slots"
  ADD CONSTRAINT "service_consultation_slots_requestId_fkey"
  FOREIGN KEY ("requestId") REFERENCES "service_requests"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Prevent any overlapping consultation slots, including simultaneous administrative inserts.
ALTER TABLE "service_consultation_slots" ADD CONSTRAINT "service_slots_no_overlap" EXCLUDE USING GIST (tsrange("startsAt", "endsAt", '[)') WITH &&);
