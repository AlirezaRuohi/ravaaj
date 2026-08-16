import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { decodeSlug } from "@/lib/slugify";
import { queueContentEditRequest } from "@/lib/data/content-review";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

const PUBLIC_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const HIDDEN_STATUSES: ReviewStatus[] = [ReviewStatus.rejected, ReviewStatus.removed];

type JsonRecord = Record<string, unknown>;
export type NeedConnectionCommand = {
  operation: "connect" | "disconnect";
  kind: "product" | "campaign";
  entitySlug: string;
  requestedByUserId: string;
};

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...(value as JsonRecord) } : {};
}
function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
function stringList(value: unknown) {
  return Array.isArray(value) ? value.map(text).filter(Boolean) : [];
}
function relationSlugs(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => typeof item === "string" ? item.trim() : text(asRecord(item).slug)).filter(Boolean)
    : [];
}
function withoutNeedSlug(value: unknown) {
  const meta = asRecord(value);
  delete meta.needSlug;
  return meta;
}
function removeProductReference(value: unknown, productSlug: string) {
  const meta = asRecord(value);
  if (Array.isArray(meta.relatedProducts)) {
    meta.relatedProducts = meta.relatedProducts.filter((item) => typeof item === "string" ? item.trim() !== productSlug : text(asRecord(item).slug) !== productSlug);
  }
  if (Array.isArray(meta.relatedProductSlugs)) {
    meta.relatedProductSlugs = stringList(meta.relatedProductSlugs).filter((slug) => slug !== productSlug);
  }
  return meta;
}

export async function applyNeedConnectionCommand(needSlug: string, command: NeedConnectionCommand, options?: { isAdmin?: boolean }) {
  const need = await prisma.need.findUnique({
    where: { slug: decodeSlug(needSlug) },
    select: { id: true, slug: true, authorUserId: true, ownerWorkspaceId: true, status: true, metadata: true },
  });
  if (!need) return { ok: false as const, status: 404, error: "نیاز پیدا نشد." };
  const entitySlug = text(command.entitySlug);
  if (!entitySlug) return { ok: false as const, status: 400, error: "مورد انتخابی معتبر نیست." };

  if (command.kind === "product") {
    const product = await prisma.product.findUnique({ where: { slug: entitySlug }, select: { creatorId: true, ownerWorkspaceId: true, status: true, metadata: true } });
    if (!product) return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
    const canManage = Boolean(options?.isAdmin) || await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: product.ownerWorkspaceId, legacyOwnerUserId: product.creatorId }) || await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId });
    if (!canManage) return { ok: false as const, status: 403, error: "اجازه مدیریت این اتصال را نداری." };
    if (HIDDEN_STATUSES.includes(product.status)) return { ok: false as const, status: 400, error: "این محصول قابل اتصال نیست." };
    const productMeta = asRecord(product.metadata);
    const currentNeedSlug = text(productMeta.needSlug);

    if (command.operation === "connect") {
      if (currentNeedSlug && currentNeedSlug !== need.slug) return { ok: false as const, status: 409, error: "این محصول به نیاز دیگری متصل است." };
      await prisma.product.update({ where: { slug: entitySlug }, data: { metadata: { ...productMeta, needSlug: need.slug } as Prisma.InputJsonValue } });
      return { ok: true as const };
    }

    const needMetadata = asRecord(need.metadata);
    const explicitlyLinked = [...relationSlugs(needMetadata.relatedProducts), ...stringList(needMetadata.relatedProductSlugs)].includes(entitySlug);
    const metadataLinked = currentNeedSlug === need.slug;
    if (!explicitlyLinked && !metadataLinked) return { ok: false as const, status: 409, error: "این محصول به این نیاز متصل نیست." };
    await prisma.$transaction([
      ...(metadataLinked ? [prisma.product.update({ where: { slug: entitySlug }, data: { metadata: withoutNeedSlug(productMeta) as Prisma.InputJsonValue } })] : []),
      prisma.need.update({ where: { id: need.id }, data: { metadata: removeProductReference(need.metadata, entitySlug) as Prisma.InputJsonValue } }),
    ]);
    return { ok: true as const };
  }

  const campaign = await prisma.campaign.findUnique({ where: { slug: entitySlug }, select: { creatorId: true, ownerWorkspaceId: true, status: true, needId: true, metadata: true } });
  if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
  const canManage = Boolean(options?.isAdmin) || await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: campaign.ownerWorkspaceId, legacyOwnerUserId: campaign.creatorId }) || await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId });
  if (!canManage) return { ok: false as const, status: 403, error: "اجازه مدیریت این اتصال را نداری." };
  if (HIDDEN_STATUSES.includes(campaign.status)) return { ok: false as const, status: 400, error: "این همراهی قابل اتصال نیست." };
  const metadata = asRecord(campaign.metadata);
  const metadataNeedSlug = text(metadata.needSlug);

  if (command.operation === "connect") {
    if ((campaign.needId && campaign.needId !== need.id) || (metadataNeedSlug && metadataNeedSlug !== need.slug)) return { ok: false as const, status: 409, error: "این همراهی به نیاز دیگری متصل است." };
    await prisma.campaign.update({ where: { slug: entitySlug }, data: { needId: need.id, metadata: { ...metadata, needSlug: need.slug } as Prisma.InputJsonValue } });
    return { ok: true as const };
  }

  if (campaign.needId !== need.id && metadataNeedSlug !== need.slug) return { ok: false as const, status: 409, error: "این همراهی به این نیاز متصل نیست." };
  await prisma.campaign.update({
    where: { slug: entitySlug },
    data: {
      ...(campaign.needId === need.id ? { needId: null } : {}),
      ...(metadataNeedSlug === need.slug ? { metadata: withoutNeedSlug(metadata) as Prisma.InputJsonValue } : {}),
    },
  });
  return { ok: true as const };
}

export async function queueOrApplyNeedConnection(needSlug: string, command: NeedConnectionCommand, options?: { isAdmin?: boolean }) {
  const need = await prisma.need.findUnique({
    where: { slug: decodeSlug(needSlug) },
    select: { id: true, slug: true, title: true, authorUserId: true, ownerWorkspaceId: true, status: true },
  });
  if (!need) return { ok: false as const, status: 404, error: "نیاز پیدا نشد." };
  if (options?.isAdmin || !PUBLIC_STATUSES.includes(need.status)) return applyNeedConnectionCommand(need.slug, command, options);

  const entitySlug = text(command.entitySlug);
  if (!entitySlug) return { ok: false as const, status: 400, error: "مورد انتخابی معتبر نیست." };
  if (command.kind === "product") {
    const product = await prisma.product.findUnique({
      where: { slug: entitySlug },
      select: { creatorId: true, ownerWorkspaceId: true, status: true, metadata: true },
    });
    if (!product) return { ok: false as const, status: 404, error: "محصول پیدا نشد." };
    if (!options?.isAdmin) {
      const canManageProduct = await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: product.ownerWorkspaceId, legacyOwnerUserId: product.creatorId });
      const canManageNeed = await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId });
      if (!canManageProduct && !canManageNeed) return { ok: false as const, status: 403, error: "اجازه مدیریت این اتصال را نداری." };
    }
    if (HIDDEN_STATUSES.includes(product.status)) return { ok: false as const, status: 400, error: "این محصول قابل اتصال نیست." };
    const productMeta = asRecord(product.metadata);
    const currentNeedSlug = text(productMeta.needSlug);
    if (command.operation === "connect" && currentNeedSlug && currentNeedSlug !== need.slug) {
      return { ok: false as const, status: 409, error: "این محصول به نیاز دیگری متصل است." };
    }
    if (command.operation === "disconnect") {
      const needMeta = await prisma.need.findUnique({
        where: { id: need.id },
        select: { metadata: true },
      });
      const needMetadata = asRecord(needMeta?.metadata);
      const explicit = [
        ...relationSlugs(needMetadata.relatedProducts),
        ...stringList(needMetadata.relatedProductSlugs),
      ].includes(entitySlug);
      if (currentNeedSlug !== need.slug && !explicit) return { ok: false as const, status: 409, error: "این محصول به این نیاز متصل نیست." };
    }
  } else {
    const campaign = await prisma.campaign.findUnique({
      where: { slug: entitySlug },
      select: { creatorId: true, ownerWorkspaceId: true, status: true, needId: true, metadata: true },
    });
    if (!campaign) return { ok: false as const, status: 404, error: "همراهی پیدا نشد." };
    if (!options?.isAdmin) {
      const canManageCampaign = await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: campaign.ownerWorkspaceId, legacyOwnerUserId: campaign.creatorId });
      const canManageNeed = await userCanManageOwnedEntity({ userId: command.requestedByUserId, ownerWorkspaceId: need.ownerWorkspaceId, legacyOwnerUserId: need.authorUserId });
      if (!canManageCampaign && !canManageNeed) return { ok: false as const, status: 403, error: "اجازه مدیریت این اتصال را نداری." };
    }
    if (HIDDEN_STATUSES.includes(campaign.status)) return { ok: false as const, status: 400, error: "این همراهی قابل اتصال نیست." };
    const metadataNeedSlug = text(asRecord(campaign.metadata).needSlug);
    if (command.operation === "connect" && ((campaign.needId && campaign.needId !== need.id) || (metadataNeedSlug && metadataNeedSlug !== need.slug))) {
      return { ok: false as const, status: 409, error: "این همراهی به نیاز دیگری متصل است." };
    }
    if (command.operation === "disconnect" && campaign.needId !== need.id && metadataNeedSlug !== need.slug) {
      return { ok: false as const, status: 409, error: "این همراهی به این نیاز متصل نیست." };
    }
  }

  const queued = await queueContentEditRequest({
    contentType: "need",
    contentId: need.id,
    contentSlug: need.slug,
    contentTitle: need.title,
    ownerUserId: command.requestedByUserId,
    proposedFields: { __needConnection: command },
    currentSnapshot: { operation: command.operation, kind: command.kind, entitySlug: command.entitySlug },
    highRiskFields: ["__needConnection"],
    requestScope: `need-connection:${command.operation}:${command.kind}:${command.entitySlug}`,
    dedupePending: true,
  });
  return { ok: true as const, pendingReview: true as const, requestId: queued.requestId };
}
