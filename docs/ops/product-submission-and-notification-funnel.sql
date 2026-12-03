-- Ravaaj creation funnel; aggregate only. Replace $1/$2 with the start/end of a bounded window.
-- An authenticated form can emit more than one attempt; use unique form session keys.
-- Missing events from older releases do not mean the user failed to perform the action.
SELECT "eventType" AS stage,
       metadata->>'mode' AS mode,
       metadata->>'step' AS step,
       count(DISTINCT "sessionKey") AS form_sessions
FROM analytics_events
WHERE source = 'product_submission_form'
  AND "createdAt" >= $1::timestamptz AND "createdAt" < $2::timestamptz
  AND "eventType" IN ('form_started','step_viewed','draft_resumed','draft_saved',
                     'submit_attempted','validation_blocked','submitted')
GROUP BY 1,2,3
ORDER BY 2,3,1;

-- Seven-day conversion cohort. Exclude drafts less than seven days old
-- to avoid counting drafts that have not yet had the full opportunity.
WITH cohort AS (
  SELECT CASE WHEN metadata->>'firstSavedAsDraftAt' ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9:.]{8,12}Z$'
              THEN (metadata->>'firstSavedAsDraftAt')::timestamptz END AS saved,
         CASE WHEN metadata->>'submittedFromDraftAt' ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9:.]{8,12}Z$'
              THEN (metadata->>'submittedFromDraftAt')::timestamptz END AS submitted
  FROM products WHERE metadata ? 'firstSavedAsDraftAt'
)
SELECT date_trunc('week', saved AT TIME ZONE 'Asia/Tehran') AS cohort_week,
       count(*) AS mature_drafts,
       count(*) FILTER (WHERE submitted >= saved AND submitted <= saved + interval '7 days') AS submitted_within_7_days,
       round(100.0 * count(*) FILTER (WHERE submitted >= saved AND submitted <= saved + interval '7 days') / NULLIF(count(*),0), 1) AS conversion_percent
FROM cohort
WHERE saved >= $1::timestamptz AND saved < $2::timestamptz - interval '7 days'
GROUP BY 1
ORDER BY 1 DESC;

-- Current outstanding blockers on saved drafts, not attempted-click counts.
SELECT blocker.value AS validator_field, count(*) AS outstanding_drafts
FROM products p
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE WHEN jsonb_typeof(p.metadata->'draftPublicationBlockers') = 'array'
       THEN p.metadata->'draftPublicationBlockers' ELSE '[]'::jsonb END
) AS blocker(value)
WHERE p.status = 'draft' AND blocker.value <> 'acceptedTerms'
GROUP BY 1 ORDER BY outstanding_drafts DESC;
