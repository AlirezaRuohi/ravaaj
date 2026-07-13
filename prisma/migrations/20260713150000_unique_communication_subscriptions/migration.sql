-- Keep one newsletter row per normalized email before adding the invariant.
WITH ranked_newsletter AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(data->>'email')
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, "updatedAt" DESC, id DESC
    ) AS row_number
  FROM admin_records
  WHERE entity = 'newsletter' AND NULLIF(TRIM(data->>'email'), '') IS NOT NULL
)
DELETE FROM admin_records
WHERE id IN (SELECT id FROM ranked_newsletter WHERE row_number > 1);

CREATE UNIQUE INDEX IF NOT EXISTS admin_records_newsletter_email_unique
  ON admin_records (LOWER(data->>'email'))
  WHERE entity = 'newsletter' AND NULLIF(TRIM(data->>'email'), '') IS NOT NULL;

-- Logged-in launch reminders are unique by product and user.
WITH ranked_user_reminders AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY data->>'launchKey', data->>'userId'
      ORDER BY CASE WHEN status = 'delivered' THEN 0 WHEN status = 'active' THEN 1 ELSE 2 END, "updatedAt" DESC, id DESC
    ) AS row_number
  FROM admin_records
  WHERE entity = 'launchReminders'
    AND NULLIF(TRIM(data->>'launchKey'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'userId'), '') IS NOT NULL
)
DELETE FROM admin_records
WHERE id IN (SELECT id FROM ranked_user_reminders WHERE row_number > 1);

CREATE UNIQUE INDEX IF NOT EXISTS admin_records_launch_user_unique
  ON admin_records ((data->>'launchKey'), (data->>'userId'))
  WHERE entity = 'launchReminders'
    AND NULLIF(TRIM(data->>'launchKey'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'userId'), '') IS NOT NULL;

-- Guest reminders are unique by product and normalized phone.
WITH ranked_guest_reminders AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY data->>'launchKey', data->>'phone'
      ORDER BY CASE WHEN status = 'delivered' THEN 0 WHEN status = 'active' THEN 1 ELSE 2 END, "updatedAt" DESC, id DESC
    ) AS row_number
  FROM admin_records
  WHERE entity = 'launchReminders'
    AND NULLIF(TRIM(data->>'launchKey'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'phone'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'userId'), '') IS NULL
)
DELETE FROM admin_records
WHERE id IN (SELECT id FROM ranked_guest_reminders WHERE row_number > 1);

CREATE UNIQUE INDEX IF NOT EXISTS admin_records_launch_guest_unique
  ON admin_records ((data->>'launchKey'), (data->>'phone'))
  WHERE entity = 'launchReminders'
    AND NULLIF(TRIM(data->>'launchKey'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'phone'), '') IS NOT NULL
    AND NULLIF(TRIM(data->>'userId'), '') IS NULL;
