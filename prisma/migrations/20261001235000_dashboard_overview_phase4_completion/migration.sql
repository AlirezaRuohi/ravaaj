-- Phase 4 dashboard overview completion: track whether manager-visible feedback has been seen.
ALTER TABLE "growth_feedback_responses"
  ADD COLUMN IF NOT EXISTS "seenAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "growth_feedback_responses_formId_seenAt_createdAt_idx"
  ON "growth_feedback_responses"("formId", "seenAt", "createdAt");
