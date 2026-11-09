-- Emergency Data API lockdown for Ravaaj.
--
-- Ravaaj authenticates users with its own Redis-backed sessions and accesses
-- PostgreSQL through server-side Prisma. The public Supabase Data API is not an
-- application data path. Keep trusted server roles, deny browser API roles.
--
-- All current public tables are owned by postgres. The production Prisma role
-- is verified separately after migrate deploy by verify-public-data-api-lockdown.ts.
-- Do not FORCE RLS: postgres/service_role are trusted BYPASSRLS roles.

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $lockdown$
DECLARE
  target_table record;
BEGIN
  FOR target_table IN
    SELECT n.nspname, c.relname
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
    ORDER BY c.relname
  LOOP
    EXECUTE format(
      'ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',
      target_table.nspname,
      target_table.relname
    );

    EXECUTE format(
      'REVOKE ALL PRIVILEGES ON TABLE %I.%I FROM PUBLIC, anon, authenticated',
      target_table.nspname,
      target_table.relname
    );
  END LOOP;
END;
$lockdown$;

-- Also close schema resolution, including existing platform-owned functions
-- and objects created with supabase_admin's immutable platform defaults.
REVOKE ALL PRIVILEGES ON SCHEMA public FROM PUBLIC, anon, authenticated;

-- Preserve the trusted server-side Prisma/service-role schema boundary.
GRANT USAGE ON SCHEMA public TO postgres, service_role;

-- No public or browser-role access to current/future sequences.
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public
  FROM PUBLIC, anon, authenticated;

-- Prisma migrations create application objects as postgres. Prevent those
-- future objects from reopening direct Data API access.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

-- Existing functions owned by supabase_admin cannot have their ACLs altered
-- by the Prisma role. Removing schema USAGE above blocks anon/authenticated
-- from resolving those functions; service_role keeps its explicit schema grant.

NOTIFY pgrst, 'reload schema';

COMMIT;
