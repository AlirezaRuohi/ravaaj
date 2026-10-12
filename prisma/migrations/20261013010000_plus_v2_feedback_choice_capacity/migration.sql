-- Widen the existing constraint without rewriting saved choices or responses.
-- Keep the original migration intact for databases where it already ran.
ALTER TABLE "plus_v2_feedback_configs"
  DROP CONSTRAINT "plus_v2_feedback_choices_check",
  ADD CONSTRAINT "plus_v2_feedback_choices_check"
    CHECK (jsonb_typeof("choices") = 'array' AND jsonb_array_length("choices") BETWEEN 1 AND 4);
