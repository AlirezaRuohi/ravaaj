ALTER TABLE "admin_users" ADD COLUMN "userId" TEXT;

CREATE UNIQUE INDEX "admin_users_userId_key" ON "admin_users"("userId");

ALTER TABLE "admin_users"
ADD CONSTRAINT "admin_users_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
