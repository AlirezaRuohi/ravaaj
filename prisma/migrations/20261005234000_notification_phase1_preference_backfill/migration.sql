-- Phase 1 conservative preference migration.
-- Preserve legacy opt-outs and do not silently opt existing accounts into newly introduced email classes.

WITH legacy AS (
  SELECT
    u."id",
    CASE
      WHEN jsonb_typeof(COALESCE(u."notificationSettings", '{}'::jsonb) -> 'emailAlerts') = 'boolean'
        THEN (u."notificationSettings" ->> 'emailAlerts')::boolean
      ELSE false
    END AS email_alerts,
    CASE
      WHEN jsonb_typeof(COALESCE(u."notificationSettings", '{}'::jsonb) -> 'productUpdates') = 'boolean'
        THEN (u."notificationSettings" ->> 'productUpdates')::boolean
      ELSE true
    END AS product_updates,
    CASE
      WHEN jsonb_typeof(COALESCE(u."notificationSettings", '{}'::jsonb) -> 'weeklyDigest') = 'boolean'
        THEN (u."notificationSettings" ->> 'weeklyDigest')::boolean
      ELSE true
    END AS weekly_digest,
    CASE
      WHEN jsonb_typeof(COALESCE(u."notificationSettings", '{}'::jsonb) -> 'launchStatus') = 'boolean'
        THEN (u."notificationSettings" ->> 'launchStatus')::boolean
      ELSE true
    END AS launch_status
  FROM "users" u
),
mapped AS (
  SELECT
    "id",
    email_alerts,
    CASE WHEN product_updates THEN 'on' ELSE 'off' END AS product_override,
    CASE WHEN weekly_digest THEN 'on' ELSE 'off' END AS weekly_override,
    CASE WHEN launch_status THEN 'on' ELSE 'off' END AS launch_override
  FROM legacy
)
UPDATE "notification_preferences" p
SET
  "settings" = jsonb_build_object(
    'version', 2,
    'channels', jsonb_build_object(
      'in_app', true,
      'email', m.email_alerts,
      'push', false,
      'sms', false
    ),
    'categories', jsonb_build_object(
      'content_review', jsonb_build_object('email', 'off'),
      'subscription_access', jsonb_build_object('email', 'off'),
      'activity_digest', jsonb_build_object('email', 'off')
    ),
    'events', jsonb_build_object(
      'content.product.review.approved', jsonb_build_object('in_app', m.product_override),
      'content.product.published', jsonb_build_object('in_app', m.product_override),
      'content.product.review.needs_changes', jsonb_build_object('in_app', m.product_override),
      'content.product.review.rejected', jsonb_build_object('in_app', m.product_override),
      'content.product.submitted', jsonb_build_object('in_app', m.product_override),
      'content.product.resubmitted', jsonb_build_object('in_app', m.product_override),
      'content.need.review.approved', jsonb_build_object('in_app', m.product_override),
      'content.need.published', jsonb_build_object('in_app', m.product_override),
      'content.need.review.needs_changes', jsonb_build_object('in_app', m.product_override),
      'content.need.review.rejected', jsonb_build_object('in_app', m.product_override),
      'content.need.submitted', jsonb_build_object('in_app', m.product_override),
      'content.need.resubmitted', jsonb_build_object('in_app', m.product_override),
      'content.campaign.review.approved', jsonb_build_object('in_app', m.launch_override),
      'content.campaign.published', jsonb_build_object('in_app', m.launch_override),
      'content.campaign.review.needs_changes', jsonb_build_object('in_app', m.launch_override),
      'content.campaign.review.rejected', jsonb_build_object('in_app', m.launch_override),
      'content.campaign.submitted', jsonb_build_object('in_app', m.launch_override),
      'content.campaign.resubmitted', jsonb_build_object('in_app', m.launch_override),
      'reward.ready', jsonb_build_object('in_app', m.launch_override, 'email', 'off'),
      'reward.shipped', jsonb_build_object('in_app', m.launch_override, 'email', 'off'),
      'activity.weekly_digest', jsonb_build_object('in_app', m.weekly_override, 'email', 'off')
    ),
    'quietHours', COALESCE(
      p."settings" -> 'quietHours',
      jsonb_build_object(
        'enabled', false,
        'start', '22:00',
        'end', '08:00',
        'timezone', 'Asia/Tehran',
        'channels', jsonb_build_object('email', true, 'push', true)
      )
    ),
    'pushDetailMode', COALESCE(p."settings" -> 'pushDetailMode', '"private"'::jsonb)
  ),
  "migratedFrom" = 'legacy-user-notificationSettings-v2-conservative',
  "updatedAt" = CURRENT_TIMESTAMP
FROM mapped m
WHERE p."userId" = m."id"
  AND p."recipientType" = 'USER'
  AND p."migratedFrom" = 'legacy-user-notificationSettings';
