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
REVOKE ALL ON TABLE "public"."user_supplementary_profiles" FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "public"."user_supplementary_profiles" TO service_role;

COMMIT;
