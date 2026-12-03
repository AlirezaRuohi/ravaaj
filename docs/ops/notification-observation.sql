-- Read-only, aggregate in-app evidence after rollout ($1: UTC rollout boundary).
-- A read mark, a detail view and a click are independent. Do not infer absence
-- of viewing or comprehension from missing rows. No provider data is used.
WITH recent_deliveries AS (
  SELECT d.id, d."userId", d."deliveredAt", e.type, n.id AS notification_id
  FROM notification_deliveries d
  JOIN notification_events e ON e.id = d."eventId"
  LEFT JOIN notifications n ON n."dedupeKey" = 'notification-delivery:' || d.id
    AND n."userId" = d."userId"
  WHERE d.channel = 'in_app' AND d."recipientType" = 'USER' AND d."createdAt" >= $1::timestamptz
), observations AS (
  SELECT e."entityId", e."actorUserId",
    bool_or(e."eventType" = 'NOTIFICATION_FIRST_MARKED_READ') AS marked,
    bool_or(e."eventType" = 'NOTIFICATION_FIRST_DETAIL_OPENED') AS opened,
    bool_or(e."eventType" = 'NOTIFICATION_FIRST_ACTION_CLICKED') AS clicked
  FROM analytics_events e
  JOIN recent_deliveries d ON d.notification_id = e."entityId" AND d."userId" = e."actorUserId"
  WHERE e."entityType" = 'notification' AND e.source = 'in_app' AND e."createdAt" >= $1::timestamptz
    AND e."eventType" IN ('NOTIFICATION_FIRST_MARKED_READ', 'NOTIFICATION_FIRST_DETAIL_OPENED', 'NOTIFICATION_FIRST_ACTION_CLICKED')
  GROUP BY 1, 2
)
SELECT d.type, count(*) FILTER (WHERE d."deliveredAt" IS NOT NULL) AS delivered,
  count(*) FILTER (WHERE o.marked) AS explicitly_marked,
  count(*) FILTER (WHERE o.opened) AS details_viewed,
  count(*) FILTER (WHERE o.clicked) AS action_clicked
FROM recent_deliveries d LEFT JOIN observations o
  ON o."entityId" = d.notification_id AND o."actorUserId" = d."userId"
GROUP BY d.type ORDER BY delivered DESC;
