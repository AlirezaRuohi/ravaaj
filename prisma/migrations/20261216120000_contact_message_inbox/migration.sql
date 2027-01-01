-- Admin inbox for contact form messages.
--
-- Non-destructive: adds three new append-only side tables and does not touch
-- existing rows in "contact_messages". Message status stays a free-form string
-- column, so legacy values such as 'new' keep working unchanged.

BEGIN;

CREATE TABLE IF NOT EXISTS "contact_message_status_events" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "fromStatus" TEXT,
  "toStatus" TEXT NOT NULL,
  "note" TEXT,
  "changedByAdminId" TEXT,
  "changedByEmail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_message_status_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_message_status_events_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "contact_messages"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "contact_message_status_events_messageId_createdAt_idx"
  ON "contact_message_status_events" ("messageId", "createdAt");

CREATE TABLE IF NOT EXISTS "contact_message_notes" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "authorAdminId" TEXT,
  "authorEmail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_message_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_message_notes_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "contact_messages"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "contact_message_notes_messageId_createdAt_idx"
  ON "contact_message_notes" ("messageId", "createdAt");

CREATE TABLE IF NOT EXISTS "contact_message_replies" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "sentAt" TIMESTAMP(3),
  "lastError" TEXT,
  "sendRequestId" TEXT,
  "createdByAdminId" TEXT,
  "createdByEmail" TEXT,
  "sentByAdminId" TEXT,
  "sentByEmail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_message_replies_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "contact_message_replies_messageId_fkey"
    FOREIGN KEY ("messageId") REFERENCES "contact_messages"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "contact_message_replies_sendRequestId_key"
  ON "contact_message_replies" ("sendRequestId");
CREATE INDEX IF NOT EXISTS "contact_message_replies_messageId_createdAt_idx"
  ON "contact_message_replies" ("messageId", "createdAt");

-- The application reaches PostgreSQL only through server-side Prisma.
-- RLS remains enabled and is not forced. Supabase API roles are managed
-- conditionally so this migration also works on standard PostgreSQL (Bavrik).
ALTER TABLE "contact_message_status_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contact_message_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "contact_message_replies" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  "contact_message_status_events", "contact_message_notes", "contact_message_replies"
  FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE contact_message_status_events, contact_message_notes, contact_message_replies FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE contact_message_status_events, contact_message_notes, contact_message_replies FROM authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT, INSERT ON TABLE contact_message_status_events, contact_message_notes TO service_role';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE ON TABLE contact_message_replies TO service_role';
  END IF;
END
$$;

COMMIT;
