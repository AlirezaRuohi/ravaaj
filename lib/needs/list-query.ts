export type NeedListQuery = { page?: number; limit?: number; q?: string; category?: string; statuses?: string[]; sort?: string };
type Item = { slug: string; title: string; description: string; summary?: string | null; category?: string | null;
  solutionStatus?: string; publicNeedBadge?: string; rankScore?: number; supportCount: number; readyCount: number; collectedAmount: number;
  createdAt: string; visibility?: string; isOwner?: boolean };

export function parseNeedListQuery(params: URLSearchParams): NeedListQuery {
  return { page: Number(params.get("page")) || 1, limit: Number(params.get("limit")) || 12,
    q: (params.get("q") ?? "").slice(0, 200), category: params.get("category") ?? "",
    statuses: (params.get("status") ?? "").split(",").filter(Boolean), sort: params.get("sort") ?? "today" };
}

export function pageNeedList<T extends Item>(items: T[], query: NeedListQuery = {}) {
  const limit = Number.isFinite(query.limit) ? Math.max(1, Math.min(60, Math.trunc(query.limit!))) : 12;
  const requestedPage = Number.isFinite(query.page) ? Math.max(1, Math.trunc(query.page!)) : 1;
  const q = query.q?.trim().toLowerCase();
  const availableStatuses = [...new Set(items.map((item) => item.publicNeedBadge?.trim()).filter((value): value is string => Boolean(value)))];
  const filtered = items.filter((item) => (!query.category || query.category === "همه نیازها" || item.category === query.category)
    && (!query.statuses?.length || query.statuses.includes(item.publicNeedBadge?.trim() ?? ""))
    && (!q || [item.title, item.description, item.summary, item.category, item.publicNeedBadge].join(" ").toLowerCase().includes(q)));
  filtered.sort((a, b) => {
    const ownerFirst = Number(Boolean(b.isOwner && b.visibility === "owner_only")) - Number(Boolean(a.isOwner && a.visibility === "owner_only"));
    if (ownerFirst) return ownerFirst;
    const score = (item: Item) => query.sort === "support" ? item.supportCount : query.sort === "fund" ? item.collectedAmount
      : query.sort === "ready" ? item.readyCount : query.sort === "newest" ? new Date(item.createdAt).getTime() : item.rankScore ?? 0;
    return score(b) - score(a) || b.createdAt.localeCompare(a.createdAt) || a.slug.localeCompare(b.slug);
  });
  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, pages);
  return { needs: filtered.slice((page - 1) * limit, page * limit), availableStatuses,
    pagination: { page, limit, total, pages, hasMore: page < pages } };
}
