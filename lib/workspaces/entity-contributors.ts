import { Prisma, WorkspaceTeamMemberStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { WorkspaceError } from "@/lib/workspaces/errors";
import {
  hasEntityContributorConfiguration,
  normalizeEntityContributorInput,
  normalizeEntityContributorRefs,
  type EntityContributorRef,
  type PublicEntityType,
} from "@/lib/public-profiles/entity-contributors";
import { decodeSlug } from "@/lib/slugify";
import { assertWorkspaceMemberAdminAccess } from "@/lib/workspaces/service";

function jsonRecord(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

async function loadOwnedEntity(entityType: PublicEntityType, rawSlug: string, workspaceId: string) {
  const slug = decodeSlug(rawSlug);
  if (entityType === "product") {
    const row = await prisma.product.findFirst({
      where: { slug, ownerWorkspaceId: workspaceId },
      select: { id: true, slug: true, title: true, metadata: true },
    });
    return row ? { ...row, entityType } as const : null;
  }
  if (entityType === "need") {
    const row = await prisma.need.findFirst({
      where: { slug, ownerWorkspaceId: workspaceId },
      select: { id: true, slug: true, title: true, metadata: true },
    });
    return row ? { ...row, entityType } as const : null;
  }
  const row = await prisma.campaign.findFirst({
    where: { slug, ownerWorkspaceId: workspaceId },
    select: { id: true, slug: true, title: true, metadata: true },
  });
  return row ? { ...row, entityType } as const : null;
}

async function updateEntityMetadata(
  entityType: PublicEntityType,
  entityId: string,
  metadata: Prisma.InputJsonValue,
) {
  if (entityType === "product") {
    await prisma.product.update({ where: { id: entityId }, data: { metadata } });
    return;
  }
  if (entityType === "need") {
    await prisma.need.update({ where: { id: entityId }, data: { metadata } });
    return;
  }
  await prisma.campaign.update({ where: { id: entityId }, data: { metadata } });
}

export async function listManagedWorkspaceAttributableEntities(input: {
  actorUserId: string;
  workspaceId: string;
}) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  const [products, needs, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { ownerWorkspaceId: input.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 150,
      select: { slug: true, title: true, status: true, metadata: true, updatedAt: true },
    }),
    prisma.need.findMany({
      where: { ownerWorkspaceId: input.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 150,
      select: { slug: true, title: true, status: true, contentKind: true, metadata: true, updatedAt: true },
    }),
    prisma.campaign.findMany({
      where: { ownerWorkspaceId: input.workspaceId },
      orderBy: { updatedAt: "desc" },
      take: 150,
      select: { slug: true, title: true, status: true, metadata: true, updatedAt: true },
    }),
  ]);

  return [
    ...products.map((row) => ({
      type: "product" as const,
      slug: row.slug,
      title: row.title,
      label: "محصول",
      status: row.status,
      configured: hasEntityContributorConfiguration(row.metadata),
      contributorCount: normalizeEntityContributorRefs(row.metadata).length,
      updatedAt: row.updatedAt.toISOString(),
    })),
    ...needs.map((row) => ({
      type: "need" as const,
      slug: row.slug,
      title: row.title,
      label: row.contentKind === "idea" ? "ایده" : "نیاز",
      status: row.status,
      configured: hasEntityContributorConfiguration(row.metadata),
      contributorCount: normalizeEntityContributorRefs(row.metadata).length,
      updatedAt: row.updatedAt.toISOString(),
    })),
    ...campaigns.map((row) => ({
      type: "campaign" as const,
      slug: row.slug,
      title: row.title,
      label: "همراهی",
      status: row.status,
      configured: hasEntityContributorConfiguration(row.metadata),
      contributorCount: normalizeEntityContributorRefs(row.metadata).length,
      updatedAt: row.updatedAt.toISOString(),
    })),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getManagedEntityContributorState(input: {
  actorUserId: string;
  workspaceId: string;
  entityType: PublicEntityType;
  entitySlug: string;
}) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  const entity = await loadOwnedEntity(input.entityType, input.entitySlug, input.workspaceId);
  if (!entity) throw new WorkspaceError("WORKSPACE_ENTITY_NOT_FOUND", "این محتوا متعلق به فضای کاری انتخاب‌شده نیست.", 404);

  const teamMembers = await prisma.workspaceTeamMember.findMany({
    where: {
      workspaceId: input.workspaceId,
      status: WorkspaceTeamMemberStatus.active,
      consentAt: { not: null },
    },
    select: {
      id: true,
      memberType: true,
      displayName: true,
      avatarUrl: true,
      publicTitle: true,
      consentVisible: true,
      managerVisible: true,
      publicOrder: true,
    },
    orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
    take: 100,
  });

  return {
    entity: { type: input.entityType, slug: entity.slug, title: entity.title },
    configured: hasEntityContributorConfiguration(entity.metadata),
    contributors: normalizeEntityContributorRefs(entity.metadata),
    teamMembers: teamMembers.map((member) => ({
      ...member,
      publiclyVisible: member.consentVisible && member.managerVisible,
    })),
  };
}

export async function setManagedEntityContributors(input: {
  actorUserId: string;
  workspaceId: string;
  entityType: PublicEntityType;
  entitySlug: string;
  contributors: unknown;
}) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  const entity = await loadOwnedEntity(input.entityType, input.entitySlug, input.workspaceId);
  if (!entity) throw new WorkspaceError("WORKSPACE_ENTITY_NOT_FOUND", "این محتوا متعلق به فضای کاری انتخاب‌شده نیست.", 404);

  const contributors = normalizeEntityContributorInput(input.contributors);
  const requestedIds = contributors.map((item) => item.teamMemberId);
  if (requestedIds.length) {
    const eligible = await prisma.workspaceTeamMember.findMany({
      where: {
        workspaceId: input.workspaceId,
        id: { in: requestedIds },
        status: WorkspaceTeamMemberStatus.active,
        consentAt: { not: null },
      },
      select: { id: true },
    });
    const eligibleIds = new Set(eligible.map((item) => item.id));
    const invalid = requestedIds.filter((id) => !eligibleIds.has(id));
    if (invalid.length) {
      throw new WorkspaceError(
        "INVALID_ENTITY_CONTRIBUTOR",
        "یکی از افراد انتخاب‌شده عضو تأییدشده تیم این مجموعه نیست.",
        400,
      );
    }
  }

  const metadata = jsonRecord(entity.metadata);
  const nextMetadata = {
    ...metadata,
    contributors: contributors.map((item: EntityContributorRef) => ({
      teamMemberId: item.teamMemberId,
      ...(item.roleTitle ? { roleTitle: item.roleTitle } : {}),
      ...(item.roles.length ? { roles: item.roles } : {}),
      ...(item.contribution ? { contribution: item.contribution } : {}),
      order: item.order,
    })),
  } as Prisma.InputJsonValue;

  await updateEntityMetadata(input.entityType, entity.id, nextMetadata);
  return {
    ok: true as const,
    entity: { type: input.entityType, slug: entity.slug, title: entity.title },
    configured: true,
    contributors,
  };
}
