-- Creator profile discussions are attached to the maker's workspace instead of
-- a product/need/campaign, so visitors can talk to the maker directly.
ALTER TABLE "discussions" ADD COLUMN "workspaceId" TEXT;

CREATE INDEX "discussions_workspaceId_idx" ON "discussions"("workspaceId");

ALTER TABLE "discussions" ADD CONSTRAINT "discussions_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
