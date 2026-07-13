export const ADMIN_LIST_DEFAULT_PAGE_SIZE = 24;
export const ADMIN_LIST_MIN_PAGE_SIZE = 8;
export const ADMIN_LIST_MAX_PAGE_SIZE = 100;

export type AdminListQuery = {
  q: string;
  status: string;
  risk: string;
  sort: string;
  page: number;
  pageSize: number;
};

function finiteInteger(value: string | number | null | undefined, fallback: number) {
  if (value == null || (typeof value === "string" && !value.trim())) return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
}

export function normalizeAdminPage(value: string | number | null | undefined) {
  return Math.max(1, finiteInteger(value, 1));
}

export function normalizeAdminPageSize(
  value: string | number | null | undefined,
  fallback = ADMIN_LIST_DEFAULT_PAGE_SIZE,
) {
  return Math.min(
    ADMIN_LIST_MAX_PAGE_SIZE,
    Math.max(ADMIN_LIST_MIN_PAGE_SIZE, finiteInteger(value, fallback)),
  );
}

export function parseAdminListQuery(
  searchParams: URLSearchParams,
  options: { defaultPageSize?: number; allowedSorts?: readonly string[]; defaultSort?: string } = {},
): AdminListQuery {
  const allowedSorts = options.allowedSorts ?? [];
  const defaultSort = options.defaultSort ?? allowedSorts[0] ?? "updated";
  const requestedSort = searchParams.get("sort")?.trim() || defaultSort;
  return {
    q: searchParams.get("q")?.trim().slice(0, 160) ?? "",
    status: searchParams.get("status")?.trim().slice(0, 80) ?? "",
    risk: searchParams.get("risk")?.trim().slice(0, 40) ?? "",
    sort: allowedSorts.length && !allowedSorts.includes(requestedSort) ? defaultSort : requestedSort,
    page: normalizeAdminPage(searchParams.get("page")),
    pageSize: normalizeAdminPageSize(searchParams.get("pageSize"), options.defaultPageSize),
  };
}

export function adminPaginationMeta(total: number, page: number, pageSize: number) {
  const safeTotal = Math.max(0, Math.floor(Number(total) || 0));
  const pageCount = Math.max(1, Math.ceil(safeTotal / pageSize));
  return {
    total: safeTotal,
    page,
    pageSize,
    pageCount,
    hasPreviousPage: page > 1,
    hasNextPage: page < pageCount,
  };
}
