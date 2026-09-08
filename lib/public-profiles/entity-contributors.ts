import {
  PublicProfileVisibility,
  WorkspaceTeamMemberStatus,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { resolvePublicTeamDestination } from "@/lib/public-profiles/navigation";
import { cleanPublicText } from "@/lib/public-profiles/validation";
import type { PublicTeamDestination } from "@/lib/public-profiles/types";
import { decodeSlug } from "@/lib/slugify";

export const PUBLIC_ENTITY_TYPES = ["product", "need", "campaign"] as const;
export type PublicEntityType = (typeof PUBLIC_ENTITY_TYPES)[number];

export const ENTITY_CONTRIBUTOR_ROLE_SUGGESTIONS = [
  "مدیریت محصول",
  "برنامه‌نویسی فرانت‌اند",
  "برنامه‌نویسی بک‌اند",
  "برنامه‌نویسی موبایل",
  "طراحی UI/UX",
  "طراحی گرافیک",
  "تحقیق کاربر",
  "محتوا",
  "بازاریابی",
  "فروش",
  "عملیات",
  "توسعه کسب‌وکار",
  "مشاور",
] as const;

const MAX_ENTITY_CONTRIBUTORS = 24;
const MAX_CONTRIBUTOR_ROLES = 8;
const ROLE_MAX_LENGTH = 64;
const ROLE_TITLE_MAX_LENGTH = 120;
const CONTRIBUTION_MAX_LENGTH = 320;
const VISIBLE_PERSON_PROFILE_STATES = new Set<PublicProfileVisibility>([
  PublicProfileVisibility.public,
  PublicProfileVisibility.unlisted,
]);

type JsonRecord = Record<string, unknown>;

export type EntityContributorRef = {
  teamMemberId: string;
  roleTitle: string | null;
  roles: string[];
  contribution: string | null;
  order: number;
};

export type PublicEntityContributor = {
  teamMemberId: string;
  displayName: string;
  avatarUrl: string | null;
  publicTitle: string;
  roleTitle: string;
  roles: string[];
  contribution: string | null;
  destination: PublicTeamDestination;
};

export type PublicEntityContributors = {
  entityType: PublicEntityType;
  entitySlug: string;
  mode: "entity" | "workspace";
  workspace: {
    slug: string;
    displayName: string;
  } | null;
  contributors: PublicEntityContributor[];
};

type EntityContributorSource = {
  slug: string;
  ownerWorkspaceId: string | null;
  metadata: Prisma.JsonValue | null;
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as JsonRecord
    : {};
}

export function hasEntityContributorConfiguration(metadata: unknown) {
  return Array.isArray(asRecord(metadata).contributors);
}

function finiteOrder(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 10_000 ? parsed : fallback;
}

function cleanRoles(value: unknown) {
  if (!Array.isArray(value)) return [] as string[];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of value) {
    const role = cleanPublicText(raw, ROLE_MAX_LENGTH);
    if (!role) continue;
    const key = role.toLocaleLowerCase("fa-IR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(role);
    if (result.length >= MAX_CONTRIBUTOR_ROLES) break;
  }
  return result;
}

/**
 * Contributor attribution stored on entity metadata contains references and
 * entity-specific role copy only. Public identity always comes from the
 * consent-gated WorkspaceTeamMember row and is never copied into metadata.
 */
export function normalizeEntityContributorRefs(metadata: unknown): EntityContributorRef[] {
  const raw = asRecord(metadata).contributors;
  if (!Array.isArray(raw)) return [];

  const result: EntityContributorRef[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < raw.length; index += 1) {
    const item = asRecord(raw[index]);
    const teamMemberId = cleanPublicText(item.teamMemberId, 128);
    if (!teamMemberId || seen.has(teamMemberId)) continue;
    seen.add(teamMemberId);
    const roles = cleanRoles(item.roles);
    result.push({
      teamMemberId,
      roleTitle: cleanPublicText(item.roleTitle, ROLE_TITLE_MAX_LENGTH),
      roles,
      contribution: cleanPublicText(item.contribution, CONTRIBUTION_MAX_LENGTH),
      order: finiteOrder(item.order, index),
    });
    if (result.length >= MAX_ENTITY_CONTRIBUTORS) break;
  }

  return result.sort((a, b) => a.order - b.order);
}

export function normalizeEntityContributorInput(value: unknown): EntityContributorRef[] {
  return normalizeEntityContributorRefs({ contributors: value });
}

async function loadEntitySource(entityType: PublicEntityType, rawSlug: string): Promise<EntityContributorSource | null> {
  const slug = decodeSlug(rawSlug);
  if (!slug) return null;
  if (entityType === "product") {
    return prisma.product.findUnique({
      where: { slug },
      select: { slug: true, ownerWorkspaceId: true, metadata: true },
    });
  }
  if (entityType === "need") {
    return prisma.need.findUnique({
      where: { slug },
      select: { slug: true, ownerWorkspaceId: true, metadata: true },
    });
  }
  return prisma.campaign.findUnique({
    where: { slug },
    select: { slug: true, ownerWorkspaceId: true, metadata: true },
  });
}

function publicTeamFilter(entity: EntityContributorSource) {
  const refs = normalizeEntityContributorRefs(entity.metadata);
  const configured = hasEntityContributorConfiguration(entity.metadata);
  return {
    workspaceId: entity.ownerWorkspaceId!,
    status: WorkspaceTeamMemberStatus.active,
    consentAt: { not: null },
    consentVisible: true,
    managerVisible: true,
    ...(configured ? { id: { in: refs.map((item) => item.teamMemberId) } } : {}),
  } satisfies Prisma.WorkspaceTeamMemberWhereInput;
}

export async function getPublicEntityContributors(
  entityType: PublicEntityType,
  rawSlug: string,
): Promise<PublicEntityContributors> {
  const empty: PublicEntityContributors = {
    entityType,
    entitySlug: decodeSlug(rawSlug),
    mode: "workspace",
    workspace: null,
    contributors: [],
  };

  try {
    const entity = await loadEntitySource(entityType, rawSlug);
    if (!entity?.ownerWorkspaceId) return { ...empty, entitySlug: entity?.slug ?? empty.entitySlug };

    const configured = hasEntityContributorConfiguration(entity.metadata);
    const explicitRefs = normalizeEntityContributorRefs(entity.metadata);
    const explicitById = new Map(explicitRefs.map((item) => [item.teamMemberId, item]));
    const explicitIds = explicitRefs.map((item) => item.teamMemberId);

    const workspace = await prisma.workspace.findFirst({
      where: { id: entity.ownerWorkspaceId, status: "active" },
      select: {
        slug: true,
        displayName: true,
        teamMembers: {
          where: {
            status: WorkspaceTeamMemberStatus.active,
            consentAt: { not: null },
            consentVisible: true,
            managerVisible: true,
            ...(configured ? { id: { in: explicitIds } } : {}),
          },
          select: {
            id: true,
            memberType: true,
            displayName: true,
            avatarUrl: true,
            publicTitle: true,
            publicBio: true,
            portfolioUrl: true,
            websiteUrl: true,
            publicOrder: true,
            createdAt: true,
            user: {
              select: {
                username: true,
                publicProfile: { select: { visibility: true } },
              },
            },
          },
          orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
          take: MAX_ENTITY_CONTRIBUTORS,
        },
      },
    });
    if (!workspace) return { ...empty, entitySlug: entity.slug, mode: configured ? "entity" : "workspace" };

    const rows = configured
      ? [...workspace.teamMembers].sort((a, b) => {
          const aOrder = explicitById.get(a.id)?.order ?? Number.MAX_SAFE_INTEGER;
          const bOrder = explicitById.get(b.id)?.order ?? Number.MAX_SAFE_INTEGER;
          return aOrder - bOrder || a.publicOrder - b.publicOrder || a.createdAt.getTime() - b.createdAt.getTime();
        })
      : workspace.teamMembers;

    const contributors = rows.map((member): PublicEntityContributor => {
      const ref = explicitById.get(member.id);
      const registeredProfileVisible = Boolean(
        member.user?.publicProfile?.visibility
        && VISIBLE_PERSON_PROFILE_STATES.has(member.user.publicProfile.visibility),
      );
      const destination = resolvePublicTeamDestination({
        memberType: member.memberType,
        registeredUsername: member.user?.username ?? null,
        registeredProfilePublic: registeredProfileVisible,
        portfolioUrl: member.portfolioUrl,
        websiteUrl: member.websiteUrl,
      });
      const roles = ref?.roles ?? [];
      return {
        teamMemberId: member.id,
        displayName: member.displayName,
        avatarUrl: member.avatarUrl,
        publicTitle: member.publicTitle,
        roleTitle: ref?.roleTitle || roles.join(" و ") || member.publicTitle,
        roles,
        contribution: ref?.contribution ?? null,
        destination,
      };
    });

    return {
      entityType,
      entitySlug: entity.slug,
      mode: configured ? "entity" : "workspace",
      workspace: { slug: workspace.slug, displayName: workspace.displayName },
      contributors,
    };
  } catch (error) {
    // Public pages must keep rendering during rolling deployments where the
    // public-team schema has not reached every database yet.
    if (isDatabaseSchemaDriftError(error)) return empty;
    throw error;
  }
}

/**
 * User ids are used only to derive public presentation badges. Internal access
 * roles are deliberately absent from this query so authorization can never leak
 * into the public "سازنده" label.
 */
export async function getPublicEntityContributorUserIds(
  entityType: PublicEntityType,
  rawSlug: string,
): Promise<Set<string>> {
  try {
    const entity = await loadEntitySource(entityType, rawSlug);
    if (!entity?.ownerWorkspaceId) return new Set();
    const rows = await prisma.workspaceTeamMember.findMany({
      where: { ...publicTeamFilter(entity), userId: { not: null } },
      select: { userId: true },
      take: MAX_ENTITY_CONTRIBUTORS,
    });
    return new Set(rows.flatMap((row) => row.userId ? [row.userId] : []));
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return new Set();
    throw error;
  }
}

/**
 * Public discussion badges must never be inferred from private WorkspaceMember
 * authorization. If explicit entity attribution exists it wins; otherwise the
 * consented public team is the safe fallback.
 */
export async function isPublicEntityContributorUser(input: {
  entityType: PublicEntityType;
  entitySlug: string;
  userId: string;
}) {
  try {
    const entity = await loadEntitySource(input.entityType, input.entitySlug);
    if (!entity?.ownerWorkspaceId) return false;
    const row = await prisma.workspaceTeamMember.findFirst({
      where: {
        ...publicTeamFilter(entity),
        userId: input.userId,
      },
      select: { id: true },
    });
    return Boolean(row);
  } catch (error) {
    if (isDatabaseSchemaDriftError(error)) return false;
    throw error;
  }
}
