CREATE TABLE "card_transfer_config" (
    "id" TEXT NOT NULL DEFAULT 'main',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "cardNumber" TEXT,
    "cardholderName" TEXT,
    "bankName" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "card_transfer_config_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_transfer_topups" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "cardNumber" TEXT NOT NULL,
    "cardholderName" TEXT NOT NULL,
    "bankName" TEXT,
    "status" TEXT NOT NULL DEFAULT 'awaiting_receipt',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "receiptBlobPath" TEXT,
    "receiptHash" TEXT,
    "bankReference" TEXT,
    "receiptType" TEXT,
    "receiptSize" INTEGER,
    "transferReference" TEXT,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewedByAdminId" TEXT,
    "reviewReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "card_transfer_topups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "card_transfer_amount_bounds" CHECK ("amount" BETWEEN 10000 AND 1000000000),
    CONSTRAINT "card_transfer_valid_status" CHECK ("status" IN ('awaiting_receipt', 'pending_review', 'approved', 'rejected', 'expired'))
);

CREATE UNIQUE INDEX "card_transfer_topups_paymentId_key" ON "card_transfer_topups"("paymentId");
CREATE UNIQUE INDEX "card_transfer_topups_receiptBlobPath_key" ON "card_transfer_topups"("receiptBlobPath");
CREATE UNIQUE INDEX "card_transfer_topups_receiptHash_key" ON "card_transfer_topups"("receiptHash");
CREATE UNIQUE INDEX "card_transfer_topups_bankReference_key" ON "card_transfer_topups"("bankReference");
CREATE INDEX "card_transfer_topups_userId_createdAt_idx" ON "card_transfer_topups"("userId", "createdAt");
CREATE INDEX "card_transfer_topups_status_createdAt_idx" ON "card_transfer_topups"("status", "createdAt");
ALTER TABLE "card_transfer_topups" ADD CONSTRAINT "card_transfer_topups_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "card_transfer_topups" ADD CONSTRAINT "card_transfer_topups_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
