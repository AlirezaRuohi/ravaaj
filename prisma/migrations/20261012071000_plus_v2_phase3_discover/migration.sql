CREATE TABLE "plus_v2_chat_settings" (
  "productId" TEXT PRIMARY KEY,
  "workspaceId" TEXT NOT NULL,
  "preLaunchEnabled" BOOLEAN NOT NULL DEFAULT false,
  "postLaunchEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_chat_settings_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_settings_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_settings_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT
);
CREATE INDEX "plus_v2_chat_settings_workspaceId_updatedAt_idx" ON "plus_v2_chat_settings"("workspaceId","updatedAt");

CREATE TABLE "plus_v2_chat_threads" (
  "id" TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "buyerUserId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'open',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_chat_threads_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_threads_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_threads_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_threads_status_check" CHECK ("status" IN ('open','closed'))
);
CREATE UNIQUE INDEX "plus_v2_chat_threads_productId_buyerUserId_key" ON "plus_v2_chat_threads"("productId","buyerUserId");
CREATE INDEX "plus_v2_chat_threads_workspaceId_updatedAt_idx" ON "plus_v2_chat_threads"("workspaceId","updatedAt");
CREATE INDEX "plus_v2_chat_threads_buyerUserId_updatedAt_idx" ON "plus_v2_chat_threads"("buyerUserId","updatedAt");

CREATE TABLE "plus_v2_chat_messages" (
  "id" TEXT PRIMARY KEY,
  "threadId" TEXT NOT NULL,
  "senderUserId" TEXT NOT NULL,
  "side" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_chat_messages_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "plus_v2_chat_threads"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_messages_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_chat_messages_side_check" CHECK ("side" IN ('buyer','maker')),
  CONSTRAINT "plus_v2_chat_messages_body_check" CHECK (char_length(btrim("body")) BETWEEN 1 AND 2000)
);
CREATE INDEX "plus_v2_chat_messages_threadId_createdAt_idx" ON "plus_v2_chat_messages"("threadId","createdAt");

CREATE TABLE "plus_v2_partner_offers" (
  "id" TEXT PRIMARY KEY,
  "productId" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "terms" TEXT NOT NULL,
  "redemptionCode" TEXT,
  "redemptionUrl" TEXT,
  "capacity" INTEGER NOT NULL,
  "used" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "createdByUserId" TEXT NOT NULL,
  "approvedByAdminId" TEXT,
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_partner_offers_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_partner_offers_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_partner_offers_creator_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_partner_offers_status_check" CHECK ("status" IN ('pending','approved','paused','rejected')),
  CONSTRAINT "plus_v2_partner_offers_capacity_check" CHECK ("capacity" > 0 AND "capacity" <= 5000 AND "used" >= 0 AND "used" <= "capacity"),
  CONSTRAINT "plus_v2_partner_offers_range_check" CHECK ("endsAt" > "startsAt")
);
CREATE INDEX "plus_v2_partner_offers_status_startsAt_endsAt_idx" ON "plus_v2_partner_offers"("status","startsAt","endsAt");
CREATE INDEX "plus_v2_partner_offers_workspaceId_status_createdAt_idx" ON "plus_v2_partner_offers"("workspaceId","status","createdAt");

CREATE TABLE "plus_v2_offer_redemptions" (
  "id" TEXT PRIMARY KEY,
  "offerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_offer_redemptions_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "plus_v2_partner_offers"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_offer_redemptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
);
CREATE UNIQUE INDEX "plus_v2_offer_redemptions_offerId_userId_key" ON "plus_v2_offer_redemptions"("offerId","userId");
CREATE INDEX "plus_v2_offer_redemptions_userId_createdAt_idx" ON "plus_v2_offer_redemptions"("userId","createdAt");

CREATE TABLE "plus_v2_selection_requests" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "windowStart" TIMESTAMP(3) NOT NULL,
  "windowEnd" TIMESTAMP(3) NOT NULL,
  "brief" TEXT NOT NULL,
  "category" TEXT,
  "budgetMax" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "staffReply" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_selection_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_selection_requests_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "plus_v2_subscriptions"("id") ON DELETE RESTRICT,
  CONSTRAINT "plus_v2_selection_requests_status_check" CHECK ("status" IN ('pending','in_review','answered','closed')),
  CONSTRAINT "plus_v2_selection_requests_budget_check" CHECK ("budgetMax" IS NULL OR "budgetMax" >= 0),
  CONSTRAINT "plus_v2_selection_requests_window_check" CHECK ("windowEnd" > "windowStart")
);
CREATE UNIQUE INDEX "plus_v2_selection_requests_subscriptionId_windowStart_key" ON "plus_v2_selection_requests"("subscriptionId","windowStart");
CREATE INDEX "plus_v2_selection_requests_userId_createdAt_idx" ON "plus_v2_selection_requests"("userId","createdAt");
CREATE INDEX "plus_v2_selection_requests_status_createdAt_idx" ON "plus_v2_selection_requests"("status","createdAt");

CREATE TABLE "plus_v2_discover_preferences" (
  "userId" TEXT PRIMARY KEY,
  "categories" JSONB NOT NULL,
  "budgetMin" INTEGER,
  "budgetMax" INTEGER,
  "notificationsOptIn" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_discover_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE,
  CONSTRAINT "plus_v2_discover_preferences_budget_check" CHECK (
    ("budgetMin" IS NULL OR "budgetMin" >= 0) AND
    ("budgetMax" IS NULL OR "budgetMax" >= 0) AND
    ("budgetMin" IS NULL OR "budgetMax" IS NULL OR "budgetMax" >= "budgetMin")
  ),
  CONSTRAINT "plus_v2_discover_preferences_categories_check" CHECK (jsonb_typeof("categories") = 'array' AND jsonb_array_length("categories") <= 8)
);
CREATE INDEX "plus_v2_discover_preferences_notificationsOptIn_updatedAt_idx" ON "plus_v2_discover_preferences"("notificationsOptIn","updatedAt");

ALTER TABLE "support_tickets" ADD COLUMN "priorityTier" TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE "support_tickets" ADD CONSTRAINT "support_tickets_priorityTier_check" CHECK ("priorityTier" IN ('normal','plus'));
CREATE INDEX "support_tickets_priorityTier_status_createdAt_idx" ON "support_tickets"("priorityTier","status","createdAt");