import { pageNeedList, type NeedListQuery } from "@/lib/needs/list-query";
import { normalizeContentCategory } from "@/lib/content-taxonomy";
import { dbListNeeds, dbListNeedsForWorkspace, deriveNeedSolutionStatuses } from "@/lib/data/needs";
import { listRankedNeeds } from "@/lib/data/ranking";
import { getCurrentUser } from "@/lib/auth/session";
import { getEntityStatesForSlugs } from "@/lib/data/interactions";
import { tryGetActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { resolvePublisherIdentities, toPublicPublisherSummary } from "@/lib/public-profiles/publisher-identity";
import { readPublicNeedBadge } from "@/lib/needs/public-badge";
import { withRequestMemo } from "@/lib/cache/request-memo";

export function getNeedListData(options: NeedListQuery & { includeMine?: boolean } = {}) {
  return withRequestMemo(async () => {
    const viewer = getCurrentUser().then(async (user) => {
      const includeMine = Boolean(options.includeMine && user);
      // Workspace schema drift only affects the private enrichment.
      const activeMembership = user && includeMine ? await tryGetActiveWorkspaceForUser(user.id) : null;
      const activeWorkspaceRows = activeMembership
        ? await dbListNeedsForWorkspace(activeMembership.workspace.id, activeMembership.workspace.type === "personal" ? user?.id : null)
        : [];
      return { user, activeMembership, activeWorkspaceRows };
    });
    const [{ user, activeMembership, activeWorkspaceRows }, baseRows, rankingResult] = await Promise.all([
      viewer,
      dbListNeeds(),
      Promise.allSettled([listRankedNeeds()]),
    ]);
    const rows = [...new Map([...baseRows, ...activeWorkspaceRows]
      .filter((row) => row.status !== "removed")
      .map((row) => [row.id, row] as const)).values()];

    // Ranking, viewer reactions and solution labels improve the cards, but none
    // of them is authoritative enough to turn a healthy needs table into a 500.
    const ranking = rankingResult[0].status === "fulfilled" ? rankingResult[0].value : [];
    const degradedReasons: string[] = [];
    if (rankingResult[0].status === "rejected") {
      degradedReasons.push("ranking");
      console.error("[needs:list] ranking enrichment failed", rankingResult[0].reason);
    }

    const rankBySlug = new Map<string, { slug: string; rank: number; score: number }>(
      ranking.map((item) => [item.slug, item]),
    );
    const isOwnerOnly = (row: (typeof rows)[number]) => {
      const meta = (row.metadata ?? {}) as Record<string, unknown>;
      const isPublic = ["approved", "published"].includes(String(row.status)) && meta.allowPublic !== false && meta.allowPublic !== "false";
      const ownedByActiveWorkspace = Boolean(activeMembership && row.ownerWorkspaceId === activeMembership.workspace.id);
      const legacyPersonalOwner = Boolean(activeMembership?.workspace.type === "personal" && user && !row.ownerWorkspaceId && row.authorUserId === user.id);
      return Boolean((ownedByActiveWorkspace || legacyPersonalOwner) && !isPublic);
    };
    const sortedRows = [...rows].sort((a, b) => {
      const ownerPriority = Number(isOwnerOnly(b)) - Number(isOwnerOnly(a));
      if (ownerPriority) return ownerPriority;
      const rankA = rankBySlug.get(a.slug)?.rank;
      const rankB = rankBySlug.get(b.slug)?.rank;
      if (rankA != null || rankB != null) return (rankA ?? 999_999) - (rankB ?? 999_999);
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const needs = sortedRows.map((n) => {
      const meta = (n.metadata ?? {}) as Record<string, unknown>;
      return {
        slug: n.slug,
        title: n.title,
        description: n.description,
        summary: typeof meta.summary === "string" ? meta.summary : typeof meta.subtitle === "string" ? meta.subtitle : null,
        category: normalizeContentCategory(n.category),
        cover: (typeof meta.coverImage === "string" && meta.coverImage) || (typeof meta.cover === "string" && meta.cover) || (typeof meta.image === "string" && meta.image) || null,
        supportCount: n.wantsCount,
        readyCount: n.testersCount,
        collectedAmount: n.collectedAmount,
        publicNeedBadge: readPublicNeedBadge(meta),
        createdAt: n.createdAt.toISOString(),
        rank: rankBySlug.get(n.slug)?.rank ?? null,
        rankScore: rankBySlug.get(n.slug)?.score ?? 0,
        supported: false,
        loggedIn: Boolean(user),
        reviewStatus: n.status,
        isOwner: Boolean(activeMembership && (n.ownerWorkspaceId === activeMembership.workspace.id || (activeMembership.workspace.type === "personal" && !n.ownerWorkspaceId && user && n.authorUserId === user.id))),
        visibility: ["approved", "published"].includes(String(n.status)) && meta.allowPublic !== false && meta.allowPublic !== "false" ? "public" as const : "owner_only" as const,
      };
    });
    const result = pageNeedList(needs, options);
    const rowsBySlug = new Map(sortedRows.map((row) => [row.slug, row]));
    const pageRows = result.needs.flatMap(({ slug }) => {
      const row = rowsBySlug.get(slug);
      return row ? [row] : [];
    });
    const [solutionResult, publisherResult, viewerStatesResult] = await Promise.allSettled([
      deriveNeedSolutionStatuses(pageRows),
      resolvePublisherIdentities(
        pageRows
          .map((row) => row.ownerWorkspaceId)
          .filter((id): id is string => Boolean(id)),
      ),
      user ? getEntityStatesForSlugs(user.id, "need", result.needs.map((need) => need.slug)) : Promise.resolve(null),
    ]);
    const solutionStatuses = solutionResult.status === "fulfilled" ? solutionResult.value : new Map<string, "بدون راه‌حل">();
    const publisherIdentities = publisherResult.status === "fulfilled" ? publisherResult.value : new Map();
    if (solutionResult.status === "rejected") {
      degradedReasons.push("solution_status");
      console.error("[needs:list] solution enrichment failed", solutionResult.reason);
    }
    if (publisherResult.status === "rejected") {
      degradedReasons.push("publisher_identity");
      console.error("[needs:list] publisher identity enrichment failed closed", publisherResult.reason);
    }

    const visibleNeeds = result.needs.map((need) => {
      const owner = rowsBySlug.get(need.slug)?.ownerWorkspaceId;
      const publisher = owner ? publisherIdentities.get(owner) : null;
      const solutionStatus = solutionStatuses.get(need.slug) ?? "بدون راه‌حل";
      return {
        ...need,
        solutionStatus,
        hasSolution: solutionStatus !== "بدون راه‌حل",
        hasRelatedProduct: solutionStatus === "محصول مرتبط دارد",
        publisher: publisher ? toPublicPublisherSummary(publisher) : null,
      };
    });
    if (user) {
      if (viewerStatesResult.status === "fulfilled") {
        const states = viewerStatesResult.value;
        for (const need of visibleNeeds) need.supported = states?.[need.slug]?.support ?? false;
      } else {
        degradedReasons.push("viewer_interactions");
        console.error("[needs:list] viewer interaction enrichment failed", viewerStatesResult.reason);
      }
    }
    return { ...result, needs: visibleNeeds, degraded: degradedReasons.length > 0, degradedReasons };
  });
}
