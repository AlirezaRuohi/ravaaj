CREATE TABLE "workspace_slug_aliases" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "workspace_slug_aliases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "workspace_slug_aliases_slug_key" ON "workspace_slug_aliases"("slug");
CREATE INDEX "workspace_slug_aliases_workspaceId_createdAt_idx" ON "workspace_slug_aliases"("workspaceId", "createdAt");

ALTER TABLE "workspace_slug_aliases"
  ADD CONSTRAINT "workspace_slug_aliases_workspaceId_fkey"
  FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
