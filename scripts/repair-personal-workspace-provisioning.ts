import "dotenv/config";
import { Prisma, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "../lib/db/prisma";
import { ensurePersonalWorkspaceForUser } from "../lib/workspaces/service";

async function main() {
  const candidates = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT u."id" AS "id"
    FROM "users" u
    WHERE NOT EXISTS (
      SELECT 1 FROM "workspaces" w WHERE w."id" = 'ws_personal_' || u."id"
    ) OR NOT EXISTS (
      SELECT 1 FROM "workspace_members" m
      WHERE m."workspaceId" = 'ws_personal_' || u."id"
        AND m."userId" = u."id"
        AND m."role"::text = 'owner'
        AND m."status" = 'active'
    )
    ORDER BY u."id"
  `);

  for (const { id: userId } of candidates) {
    const workspaceId = `ws_personal_${userId}`;
    const existing = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, type: true },
    });
    if (!existing) {
      const workspace = await ensurePersonalWorkspaceForUser(userId);
      if (workspace.id !== workspaceId) {
        throw new Error("Personal workspace provisioning requires manual reconciliation");
      }
    } else if (existing.type !== WorkspaceType.personal) {
      throw new Error("A canonical personal workspace has an unexpected type");
    }

    await prisma.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId, userId } },
      create: { workspaceId, userId, role: WorkspaceMemberRole.owner, status: "active" },
      update: { role: WorkspaceMemberRole.owner, status: "active" },
    });
  }

  console.log(`Personal workspace provisioning repaired ${candidates.length} account(s).`);
}

main()
  .catch((error) => {
    console.error("Personal workspace provisioning repair failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
