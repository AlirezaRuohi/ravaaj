-- Service intake is accessed by the application server, like the other public-schema tables.
BEGIN;

ALTER TABLE "public"."service_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."service_consultation_slots" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  "public"."service_requests", "public"."service_consultation_slots"
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  "public"."service_requests", "public"."service_consultation_slots"
  TO service_role;

COMMIT;
