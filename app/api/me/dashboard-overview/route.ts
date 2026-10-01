import { NextResponse } from "next/server";
import { Prisma, ReviewStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { resolveProductIcon, type PublicProductMetadata } from "@/lib/data/products";
import { resolvePublisherIdentity } from "@/lib/public-profiles/publisher-identity";
import { getWorkspaceEntitlementState } from "@/lib/revenue/entitlements";
import { getWorkspaceQuotaUsage } from "@/lib/revenue/quotas";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

const LIVE_PRODUCT_STATUSES = [ReviewStatus.approved, ReviewStatus.published] as const;
const ACTION_PRODUCT_STATUSES = [ReviewStatus.draft, ReviewStatus.needs_edit, ReviewStatus.rejected, ReviewStatus.paused] as const;

function noStore(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

function productWhere(input: {
  workspaceId: string;
  workspaceType: WorkspaceType;
  userId: string;
}): Prisma.ProductWhereInput {
  return {
    OR: [
      { ownerWorkspaceId: input.workspaceId },
      ...(input.workspaceType === WorkspaceType.personal
        ? [{ ownerWorkspaceId: null, creatorId: input.userId }]
        : []),
    ],
  };
}

function productStatusLabel(status: ReviewStatus) {
  if (status === ReviewStatus.published || status === ReviewStatus.approved) return "منتشرشده";
  if (status === ReviewStatus.pending_review) return "در انتظار بررسی";
  if (status === ReviewStatus.needs_edit) return "نیازمند اصلاح";
  if (status === ReviewStatus.draft) return "پیش‌نویس";
  if (status === ReviewStatus.rejected) return "ردشده";
  if (status === ReviewStatus.paused) return "متوقف‌شده";
  return status;
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return noStore({ ok: false, message: "ابتدا وارد رواج شو." }, 401);

  const requestedWorkspaceId =
    new URL(request.url).searchParams.get("workspaceId")?.trim() || null;

  try {
    const membership = requestedWorkspaceId
      ? await getWorkspaceMembership(userId, requestedWorkspaceId)
      : await getActiveWorkspaceForUser(userId);

    if (
      !membership ||
      membership.status !== "active" ||
      membership.workspace.status !== "active"
    ) {
      return noStore({ ok: false, message: "به این هویت دسترسی نداری." }, 403);
    }

    const workspaceId = membership.workspace.id;
    const publisher = await resolvePublisherIdentity(workspaceId);
    const canManageContent = canManageWorkspaceContent(membership.role);

    let content:
      | {
          metrics: {
            publishedProducts: number;
            pendingReviewProducts: number;
            needsActionProducts: number;
          };
          actions: Array<{
            id: string;
            kind: "draft" | "review-change";
            title: string;
            detail: string;
            href: string;
          }>;
          products: Array<{
            slug: string;
            title: string;
            icon: string;
            status: string;
            rawStatus: ReviewStatus;
            stage: string | null;
            updatedAt: string;
            supportCount: number;
            publicHref: string | null;
            manageHref: string;
            analyticsHref: string;
          }>;
        }
      | null = null;

    if (canManageContent) {
      const where = productWhere({
        workspaceId,
        workspaceType: membership.workspace.type,
        userId,
      });

      const [products, publishedProducts, pendingReviewProducts, needsActionProducts, actionProducts] =
        await Promise.all([
          prisma.product.findMany({
            where,
            orderBy: { updatedAt: "desc" },
            take: 6,
            select: {
              id: true,
              slug: true,
              title: true,
              status: true,
              stage: true,
              metadata: true,
              updatedAt: true,
            },
          }),
          prisma.product.count({
            where: { AND: [where, { status: { in: [...LIVE_PRODUCT_STATUSES] } }] },
          }),
          prisma.product.count({
            where: { AND: [where, { status: ReviewStatus.pending_review }] },
          }),
          prisma.product.count({
            where: { AND: [where, { status: { in: [...ACTION_PRODUCT_STATUSES] } }] },
          }),
          prisma.product.findMany({
            where: {
              AND: [
                where,
                { status: { in: [ReviewStatus.needs_edit, ReviewStatus.draft] } },
              ],
            },
            orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
            take: 4,
            select: {
              slug: true,
              title: true,
              status: true,
              updatedAt: true,
            },
          }),
        ]);

      const supportRows = products.length
        ? await prisma.entityInteraction.groupBy({
            by: ["slug"],
            where: {
              entityType: "product",
              type: "support",
              slug: { in: products.map((product) => product.slug) },
            },
            _count: { _all: true },
          })
        : [];

      const supportBySlug = new Map(
        supportRows.map((row) => [row.slug, row._count._all]),
      );

      const workspaceQuery = encodeURIComponent(workspaceId);

      content = {
        metrics: {
          publishedProducts,
          pendingReviewProducts,
          needsActionProducts,
        },
        actions: actionProducts.map((product) => ({
          id: product.slug,
          kind:
            product.status === ReviewStatus.needs_edit
              ? ("review-change" as const)
              : ("draft" as const),
          title:
            product.status === ReviewStatus.needs_edit
              ? \`اصلاح «\${product.title}»\`
              : \`تکمیل پیش‌نویس «\${product.title}»\`,
          detail:
            product.status === ReviewStatus.needs_edit
              ? "بازبینی برای این محصول اصلاح خواسته است."
              : "این محصول هنوز به مرحله ارسال برای بررسی نرسیده است.",
          href: \`/me?view=products&tab=action&product=\${encodeURIComponent(product.slug)}&workspace=\${workspaceQuery}\`,
        })),
        products: products.map((product) => {
          const metadata =
            product.metadata && typeof product.metadata === "object"
              ? (product.metadata as PublicProductMetadata)
              : ({} as PublicProductMetadata);
          const isPublic = LIVE_PRODUCT_STATUSES.includes(
            product.status as (typeof LIVE_PRODUCT_STATUSES)[number],
          );
          return {
            slug: product.slug,
            title: product.title,
            icon: resolveProductIcon(metadata),
            status: productStatusLabel(product.status),
            rawStatus: product.status,
            stage: product.stage,
            updatedAt: product.updatedAt.toISOString(),
            supportCount: supportBySlug.get(product.slug) ?? 0,
            publicHref: isPublic
              ? \`/products/\${encodeURIComponent(product.slug)}\`
              : null,
            manageHref: \`/me?view=products&product=\${encodeURIComponent(product.slug)}&workspace=\${workspaceQuery}\`,
            analyticsHref: \`/me/revenue/insights/\${encodeURIComponent(product.slug)}?workspace=\${workspaceQuery}\`,
          };
        }),
      };
    }

    let plan:
      | {
          ok: true;
          key: string;
          name: string;
          isPlus: boolean;
          usage: Awaited<ReturnType<typeof getWorkspaceQuotaUsage>>;
        }
      | { ok: false; message: string };

    try {
      const [entitlementState, usage] = await Promise.all([
        getWorkspaceEntitlementState(workspaceId),
        getWorkspaceQuotaUsage(workspaceId),
      ]);
      plan = {
        ok: true,
        key: entitlementState.plan.key,
        name: entitlementState.plan.name,
        isPlus: entitlementState.plan.key === "pro",
        usage,
      };
    } catch (error) {
      console.error("[me:dashboard-overview] plan/usage failed", {
        workspaceId,
        error,
      });
      plan = {
        ok: false,
        message: "اطلاعات پلن و مصرف امکانات دریافت نشد. دوباره تلاش کن.",
      };
    }

    return noStore({
      ok: true,
      workspace: {
        id: workspaceId,
        type: membership.workspace.type,
        role: membership.role,
        displayName: publisher.displayName,
        image: publisher.image,
        plusBadge: publisher.plusBadge,
        profileHref: publisher.profileHref,
        canManageContent,
      },
      content,
      plan,
    });
  } catch (error) {
    console.error("[me:dashboard-overview] failed", error);
    return noStore(
      {
        ok: false,
        message: "نمای کلی این هویت دریافت نشد. دوباره تلاش کن.",
      },
      500,
    );
  }
}
