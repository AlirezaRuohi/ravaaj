CREATE TABLE "plus_v2_feedback_configs" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "choices" JSONB NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "textEnabled" BOOLEAN NOT NULL DEFAULT true,
  "createdByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_feedback_configs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "plus_v2_feedback_target_check" CHECK ("targetType" IN ('product', 'need', 'campaign')),
  CONSTRAINT "plus_v2_feedback_choices_check" CHECK (jsonb_typeof("choices") = 'array' AND jsonb_array_length("choices") = 4)
);
CREATE UNIQUE INDEX "plus_v2_feedback_configs_targetType_targetId_key" ON "plus_v2_feedback_configs"("targetType","targetId");
CREATE INDEX "plus_v2_feedback_configs_workspaceId_active_updatedAt_idx" ON "plus_v2_feedback_configs"("workspaceId","active","updatedAt");
ALTER TABLE "plus_v2_feedback_configs"
  ADD CONSTRAINT "plus_v2_feedback_configs_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "plus_v2_feedback_entries" (
  "id" TEXT NOT NULL,
  "configId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "choiceIndex" INTEGER,
  "choiceLabel" TEXT,
  "message" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "plus_v2_feedback_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "plus_v2_feedback_choice_index_check" CHECK ("choiceIndex" IS NULL OR "choiceIndex" BETWEEN 0 AND 3),
  CONSTRAINT "plus_v2_feedback_message_length_check" CHECK ("message" IS NULL OR char_length("message") <= 2000),
  CONSTRAINT "plus_v2_feedback_nonempty_check" CHECK ("choiceIndex" IS NOT NULL OR NULLIF(btrim("message"), '') IS NOT NULL)
);
CREATE UNIQUE INDEX "plus_v2_feedback_entries_configId_userId_key" ON "plus_v2_feedback_entries"("configId","userId");
CREATE INDEX "plus_v2_feedback_entries_configId_createdAt_idx" ON "plus_v2_feedback_entries"("configId","createdAt");
ALTER TABLE "plus_v2_feedback_entries"
  ADD CONSTRAINT "plus_v2_feedback_entries_configId_fkey" FOREIGN KEY ("configId") REFERENCES "plus_v2_feedback_configs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "plus_v2_feedback_entries"
  ADD CONSTRAINT "plus_v2_feedback_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
