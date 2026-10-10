CREATE TABLE "service_requests" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "productId" TEXT,
  "serviceId" TEXT NOT NULL,
  "subcategory" TEXT,
  "description" TEXT NOT NULL,
  "contactName" TEXT NOT NULL,
  "contactWay" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'submitted',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "service_request_messages" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "senderRole" TEXT NOT NULL,
  "senderId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_request_messages_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "service_request_history" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "actorRole" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "service_request_history_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "service_requests_userId_workspaceId_createdAt_idx" ON "service_requests"("userId","workspaceId","createdAt");
CREATE INDEX "service_requests_workspaceId_createdAt_idx" ON "service_requests"("workspaceId","createdAt");
CREATE INDEX "service_requests_productId_createdAt_idx" ON "service_requests"("productId","createdAt");
CREATE INDEX "service_requests_status_createdAt_idx" ON "service_requests"("status","createdAt");
CREATE INDEX "service_request_messages_requestId_createdAt_idx" ON "service_request_messages"("requestId","createdAt");
CREATE INDEX "service_request_history_requestId_createdAt_idx" ON "service_request_history"("requestId","createdAt");
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "service_request_messages" ADD CONSTRAINT "service_request_messages_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "service_request_history" ADD CONSTRAINT "service_request_history_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
