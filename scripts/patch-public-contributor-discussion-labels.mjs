import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0) throw new Error(`Patch target not found: ${label}`);
  const second = source.indexOf(before, first + before.length);
  if (second >= 0) throw new Error(`Patch target is ambiguous: ${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
}

function patchFile(relativePath, patches) {
  const file = path.join(root, relativePath);
  let source = fs.readFileSync(file, "utf8");
  for (const patch of patches) {
    source = replaceOnce(source, patch.before, patch.after, patch.label);
  }
  fs.writeFileSync(file, source);
}

patchFile("lib/data/products.ts", [
  {
    label: "products public contributor import",
    before: 'import { userCanManageOwnedEntity } from "@/lib/workspaces/service";\nimport { ProductValidationError } from "@/lib/products/mutation-errors";',
    after: 'import { userCanManageOwnedEntity } from "@/lib/workspaces/service";\nimport { getPublicEntityContributorUserIds, isPublicEntityContributorUser } from "@/lib/public-profiles/entity-contributors";\nimport { ProductValidationError } from "@/lib/products/mutation-errors";',
  },
  {
    label: "product detail public maker ids",
    before: `  const makerMemberRows = p.ownerWorkspaceId
    ? await prisma.workspaceMember.findMany({
        where: { workspaceId: p.ownerWorkspaceId, status: "active" },
        select: { userId: true },
      })
    : [];
  const makerUserIds = new Set([
    ...makerMemberRows.map((item) => item.userId),
    ...(p.creatorId ? [p.creatorId] : []),
  ]);`,
    after: `  const makerUserIds = await getPublicEntityContributorUserIds("product", p.slug);`,
  },
  {
    label: "product discussion public maker role",
    before: `  const userDisplay = await resolveUserDisplay(input.userId, input.user);
  const userName = userDisplay.name;
  const isMaker = Boolean(input.userId) && await userCanManageOwnedEntity({
    userId: input.userId!,
    ownerWorkspaceId: product.ownerWorkspaceId,
    legacyOwnerUserId: product.creatorId,
  });`,
    after: `  const userDisplay = await resolveUserDisplay(input.userId, input.user);
  const userName = userDisplay.name;
  const isMaker = Boolean(input.userId) && await isPublicEntityContributorUser({
    entityType: "product",
    entitySlug: product.slug ?? slug,
    userId: input.userId!,
  });`,
  },
  {
    label: "need discussion read public maker ids",
    before: `  const makerMembers = need.ownerWorkspaceId
    ? await prisma.workspaceMember.findMany({ where: { workspaceId: need.ownerWorkspaceId, status: "active" }, select: { userId: true } })
    : [];
  const makerUserIds = new Set([
    ...makerMembers.map((item) => item.userId),
    ...(need.authorUserId ? [need.authorUserId] : []),
  ]);`,
    after: `  const makerUserIds = await getPublicEntityContributorUserIds("need", slug);`,
  },
  {
    label: "need discussion public maker role",
    before: `  const userName = await resolveUserName(input.userId, input.user);
  const isMaker = Boolean(input.userId) && await userCanManageOwnedEntity({
    userId: input.userId!,
    ownerWorkspaceId: need.ownerWorkspaceId,
    legacyOwnerUserId: need.authorUserId,
  });`,
    after: `  const userName = await resolveUserName(input.userId, input.user);
  const isMaker = Boolean(input.userId) && await isPublicEntityContributorUser({
    entityType: "need",
    entitySlug: slug,
    userId: input.userId!,
  });`,
  },
  {
    label: "reply separate authorization and public role",
    before: `  const ownerWorkspaceId = discussion.product?.ownerWorkspaceId ?? discussion.need?.ownerWorkspaceId ?? discussion.campaign?.ownerWorkspaceId ?? null;
  const legacyOwnerUserId = discussion.product?.creatorId ?? discussion.need?.authorUserId ?? discussion.campaign?.creatorId ?? null;
  const isMaker = await userCanManageOwnedEntity({
    userId: input.userId,
    ownerWorkspaceId,
    legacyOwnerUserId,
  });
  if (discussion.campaign && (!discussion.campaign.status || !PUBLIC_REVIEW_STATUSES.includes(discussion.campaign.status) || (discussion.campaign.discussionsClosed && !isMaker))) return { ok: false as const, error: "گفت‌وگوهای این همراهی بسته هستند.", status: 409 };`,
    after: `  const ownerWorkspaceId = discussion.product?.ownerWorkspaceId ?? discussion.need?.ownerWorkspaceId ?? discussion.campaign?.ownerWorkspaceId ?? null;
  const legacyOwnerUserId = discussion.product?.creatorId ?? discussion.need?.authorUserId ?? discussion.campaign?.creatorId ?? null;
  const canManageEntity = await userCanManageOwnedEntity({
    userId: input.userId,
    ownerWorkspaceId,
    legacyOwnerUserId,
  });
  const isMaker = await isPublicEntityContributorUser({
    entityType: entity.entityType,
    entitySlug: entity.entitySlug,
    userId: input.userId,
  });
  if (discussion.campaign && (!discussion.campaign.status || !PUBLIC_REVIEW_STATUSES.includes(discussion.campaign.status) || (discussion.campaign.discussionsClosed && !canManageEntity))) return { ok: false as const, error: "گفت‌وگوهای این همراهی بسته هستند.", status: 409 };`,
  },
]);

patchFile("lib/data/campaigns.ts", [
  {
    label: "campaign public contributor import",
    before: 'import { userCanManageOwnedEntity } from "@/lib/workspaces/service";\n\nexport const PUBLIC_CAMPAIGN_STATUSES',
    after: 'import { userCanManageOwnedEntity } from "@/lib/workspaces/service";\nimport { getPublicEntityContributorUserIds, isPublicEntityContributorUser } from "@/lib/public-profiles/entity-contributors";\n\nexport const PUBLIC_CAMPAIGN_STATUSES',
  },
  {
    label: "campaign discussion public maker ids",
    before: `  const campaignCreatorId = access.campaign.creatorId;`,
    after: `  const publicContributorUserIds = await getPublicEntityContributorUserIds("campaign", slug);`,
  },
  {
    label: "campaign discussion read role",
    before: `      role: discussion.userId === campaignCreatorId ? "سازنده" : "کاربر",`,
    after: `      role: discussion.userId && publicContributorUserIds.has(discussion.userId) ? "سازنده" : "کاربر",`,
  },
  {
    label: "campaign reply read role",
    before: `      replies: orderedReplies.map((reply) => ({ id: reply.id, user: reply.userName ?? "کاربر رواج", role: reply.userId === campaignCreatorId ? "سازنده" : "کاربر", text: reply.text, time: relativeFa(reply.createdAt) })),`,
    after: `      replies: orderedReplies.map((reply) => ({ id: reply.id, user: reply.userName ?? "کاربر رواج", role: reply.userId && publicContributorUserIds.has(reply.userId) ? "سازنده" : "کاربر", text: reply.text, time: relativeFa(reply.createdAt) })),`,
  },
  {
    label: "campaign add discussion public role resolver",
    before: `  const actorCanManage = input.userId ? await canManageCampaignEntity(campaign, input.userId) : false;
  if (campaign.discussionsClosed && !actorCanManage && !input.isAdmin)`,
    after: `  const actorCanManage = input.userId ? await canManageCampaignEntity(campaign, input.userId) : false;
  const isPublicContributor = input.userId
    ? await isPublicEntityContributorUser({ entityType: "campaign", entitySlug: campaign.slug, userId: input.userId })
    : false;
  if (campaign.discussionsClosed && !actorCanManage && !input.isAdmin)`,
  },
  {
    label: "campaign add discussion stored public role",
    before: `  const discussion = await prisma.discussion.create({ data: { campaignId: campaign.id, userId: input.userId, userName, userRole: input.isAdmin ? "ادمین" : actorCanManage ? "سازنده" : "کاربر", question, tag: cleanText(input.tag).slice(0, 40) || "سوال", moderationStatus: "published" } });`,
    after: `  const discussion = await prisma.discussion.create({ data: { campaignId: campaign.id, userId: input.userId, userName, userRole: input.isAdmin ? "ادمین" : isPublicContributor ? "سازنده" : "کاربر", question, tag: cleanText(input.tag).slice(0, 40) || "سوال", moderationStatus: "published" } });`,
  },
]);

console.log("Public contributor discussion label patch applied.");
