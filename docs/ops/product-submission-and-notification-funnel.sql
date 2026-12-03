-- Aggregate only. No historical inference from updatedAt: ordinary edits move that timestamp.
-- Cohorts are restricted to product drafts first created since this instrument was deployed.
WITH draft_cohorts AS (
  SELECT date_trunc('week', ("metadata"->>'firstSavedAsDraftAt')::timestamptz AT TIME ZONE 'Asia/Tehran') AS cohort_week,
         status, "metadata"->>'submittedFromDraftAt' AS submitted
  FROM products
  WHERE "metadata"->>'firstSavedAsDraftAt' IS NOT NULL
)
SELECT cohort_week, count(*) AS drafts_created,
       count(*) FILTER (WHERE submitted IS NOT NULL) AS submitted_from_draft,
       count(*) FILTER (WHERE status = 'draft') AS still_draft
FROM draft_cohorts GROUP BY 1 ORDER BY 1 DESC;

-- Starting on actual rollout, supply the rollout timestamp in both filters.
-- firstDetailOpenedAt = heading in active viewport for 750ms; not proof of comprehension.
-- read can include inline mark or bulk mark. Older events cannot be backfilled.
SELECT type, count(*) AS in_app_created, count(*) FILTER (WHERE read) AS marked_read,
       count(*) FILTER (WHERE "firstDetailOpenedAt" IS NOT NULL) AS detail_opened
FROM notifications
WHERE "createdAt" >= $1::timestamptz
GROUP BY 1 ORDER BY in_app_created DESC;

-- Latest saved validation state, not a log of attempted clicks. Old drafts with no saved
-- measurement are excluded. Terms are normally unfinished until the last step.
SELECT blocker.value AS validator_field, count(*) AS outstanding_drafts
FROM products p
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE WHEN jsonb_typeof(p.metadata->'draftPublicationBlockers') = 'array'
       THEN p.metadata->'draftPublicationBlockers' ELSE '[]'::jsonb END
) AS blocker(value)
WHERE p.status = 'draft' AND blocker.value <> 'acceptedTerms'
GROUP BY 1 ORDER BY outstanding_drafts DESC;
