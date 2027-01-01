BEGIN;

CREATE TABLE IF NOT EXISTS "public"."user_supplementary_profiles" (
    "userId" TEXT NOT NULL,
    "answers" JSONB NOT NULL,
    "step" INTEGER NOT NULL DEFAULT 0 CHECK ("step" BETWEEN 0 AND 2),
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_supplementary_profiles_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "user_supplementary_profiles_userId_fkey" FOREIGN KEY ("userId")
        REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

ALTER TABLE "public"."user_supplementary_profiles" ENABLE ROW LEVEL SECURITY;

-- Supabase defines these API roles; standard PostgreSQL deployments may not.
-- The application uses the database only through its trusted server-side Prisma user.
REVOKE ALL ON TABLE "public"."user_supplementary_profiles" FROM PUBLIC;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.user_supplementary_profiles FROM anon';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE 'REVOKE ALL ON TABLE public.user_supplementary_profiles FROM authenticated';
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_supplementary_profiles TO service_role';
    END IF;
END
$$;

COMMIT;
