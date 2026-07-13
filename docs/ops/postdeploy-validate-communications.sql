-- Phase 4 post-deploy validation. Every duplicate/orphan count should be zero.

SELECT 'newsletter_subscribers' AS table_name, COUNT(*) AS row_count FROM newsletter_subscribers
UNION ALL
SELECT 'communication_deliveries', COUNT(*) FROM communication_deliveries
UNION ALL
SELECT 'launch_reminders', COUNT(*) FROM launch_reminders
UNION ALL
SELECT 'contact_messages', COUNT(*) FROM contact_messages;

SELECT LOWER(email) AS email, COUNT(*) AS duplicate_count
FROM newsletter_subscribers
GROUP BY LOWER(email)
HAVING COUNT(*) > 1;

SELECT "launchKey", phone, COUNT(*) AS duplicate_count
FROM launch_reminders
GROUP BY "launchKey", phone
HAVING COUNT(*) > 1;

SELECT "launchKey", "userId", COUNT(*) AS duplicate_count
FROM launch_reminders
WHERE "userId" IS NOT NULL
GROUP BY "launchKey", "userId"
HAVING COUNT(*) > 1;

SELECT d.id AS orphan_delivery_id
FROM communication_deliveries d
LEFT JOIN newsletter_subscribers s ON s.id = d."subscriberId"
WHERE s.id IS NULL;

SELECT lr.id AS invalid_launch_user_id
FROM launch_reminders lr
LEFT JOIN users u ON u.id = lr."userId"
WHERE lr."userId" IS NOT NULL AND u.id IS NULL;

SELECT cm.id AS invalid_contact_user_id
FROM contact_messages cm
LEFT JOIN users u ON u.id = cm."userId"
WHERE cm."userId" IS NOT NULL AND u.id IS NULL;
