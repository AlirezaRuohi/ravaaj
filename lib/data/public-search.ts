import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SearchableItem, SearchParamsShape } from "@/lib/search-types";
import { normalizePublicSearchText, publicSearchTokens } from "@/lib/search/normalization";
import {
  getSearchCategoryNormalizedAliases,
  searchCategoryKeyFromValue,
} from "@/lib/search/category-taxonomy";
import { resolvePublisherIdentities, toPublicPublisherSummary } from "@/lib/public-profiles/publisher-identity";
import type { PublicPublisherSummary } from "@/lib/public-profiles/publisher-types";
import { normalizeProductLifecycleStage, productSearchStatusGroup, resolveProductDiscoveryKind } from "@/lib/products/presentation";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const PUBLIC_STATUS_TEXT = Prisma.sql`('approved', 'published')`;

type AnyJson = Record<string, unknown>;
type SearchCategory = Exclude<SearchableItem["category"], "all">;
type VisualIcon = SearchableItem["visual"]["icon"];
type CandidateKind = "products" | "ideas" | "campaigns";
type CandidateRow = { kind: CandidateKind; id: string };
type CandidateTotalRow = { kind: CandidateKind; count: number };

// Public search must remain readable while additive workspace migrations roll
// out. Prisma's implicit scalar selection would also request newly introduced
// ownership columns (for example ownerWorkspaceId/createdByUserId), causing the
// whole search page to fail against the immediately previous schema. Keep the
// hydration contract explicit and limited to fields that search actually uses.
const publicSearchProductSelect = {
  id: true,
  slug: true,
  title: true,
  tagline: true,
  description: true,
  category: true,
  kind: true,
  stage: true,
  priceType: true,
  priceLabel: true,
  priceAmount: true,
  demoUrl: true,
  coverImage: true,
  gallery: true,
  tags: true,
  viewCount: true,
  reactionCount: true,
  saveCount: true,
  followCount: true,
  creatorName: true,
  metadata: true,
  publishedAt: true,
  createdAt: true,
  creator: { select: { creator: { select: { status: true, verification: true } } } },
  _count: { select: { discussions: true } },
} satisfies Prisma.ProductSelect;

const publicSearchNeedSelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  category: true,
  audience: true,
  currentSolution: true,
  stage: true,
  problem: true,
  solution: true,
  demoUrl: true,
  readinessScore: true,
  wantsCount: true,
  testersCount: true,
  willingToPayCount: true,
  followerCount: true,
  collectedAmount: true,
  metadata: true,
  publishedAt: true,
  createdAt: true,
  author: { select: { creator: { select: { status: true, verification: true } } } },
  _count: { select: { discussions: true } },
} satisfies Prisma.NeedSelect;

const publicSearchCampaignSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  type: true,
  lifecycleStatus: true,
  targetAmount: true,
  currentAmount: true,
  supporterCount: true,
  deliveryDate: true,
  metadata: true,
  publishedAt: true,
  createdAt: true,
  creator: { select: { creator: { select: { status: true, verification: true, trustLevel: true } } } },
  product: { select: { coverImage: true, gallery: true, metadata: true, category: true } },
  need: { select: { category: true } },
  mediaItems: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { role: true, type: true, url: true, posterUrl: true },
  },
  _count: { select: { discussions: true } },
} satisfies Prisma.CampaignSelect;

export type PublicSearchOptions = SearchParamsShape & { page?: number; pageSize?: number };

export type PublicSearchPage = {
  items: SearchableItem[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  totals: { products: number; ideas: number; campaigns: number; all: number };
};

function asObject(value: unknown): AnyJson {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as AnyJson) : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  return ["true", "1", "yes", "بله"].includes(String(value ?? "").trim().toLowerCase());
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 12);
}

function cleanDisplayText(value: unknown): string {
  return asString(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactLabel(value: unknown, fallback: string, max = 64): string {
  const text = cleanDisplayText(value) || fallback;
  if (text.length <= max) return text;
  const sliced = text.slice(0, max + 1);
  const boundary = sliced.lastIndexOf(" ");
  return `${sliced.slice(0, boundary >= Math.floor(max * 0.65) ? boundary : max).trim()}…`;
}

function searchExcerpt(value: unknown, fallback = "", max = 220): string {
  const text = cleanDisplayText(value) || cleanDisplayText(fallback);
  if (text.length <= max) return text;
  const sliced = text.slice(0, max + 1);
  const boundary = sliced.lastIndexOf(" ");
  return `${sliced.slice(0, boundary >= Math.floor(max * 0.7) ? boundary : max).trim()}…`;
}

function firstMediaUrl(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = firstMediaUrl(item);
      if (url) return url;
    }
    return null;
  }
  const record = asObject(value);
  for (const key of ["url", "src", "imageUrl", "image", "coverImage", "cover", "posterUrl"]) {
    const url = firstMediaUrl(record[key]);
    if (url) return url;
  }
  return null;
}

function validValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  const normalized = asString(value);
  return allowed.includes(normalized as T) ? (normalized as T) : undefined;
}

function normalizeIdeaStage(value: unknown): SearchableItem["ideaStage"] {
  const normalized = asString(value).toLowerCase();
  if (["raw", "mockup", "prototype", "testable", "launch"].includes(normalized)) {
    return normalized as NonNullable<SearchableItem["ideaStage"]>;
  }
  if (["ایده خام", "مرحله اولیه", "اعتبارسنجی"].includes(normalized)) return "raw";
  if (["در حال طراحی", "ماکاپ"].includes(normalized)) return "mockup";
  if (["نمونه اولیه", "پروتوتایپ", "در حال ساخت"].includes(normalized)) return "prototype";
  if (["قابل تست", "تست‌پذیر", "تست پذیر"].includes(normalized)) return "testable";
  if (["آماده لانچ", "نزدیک لانچ", "لانچ"].includes(normalized)) return "launch";
  return undefined;
}

function mapCategory(value: unknown): SearchCategory {
  return searchCategoryKeyFromValue(value);
}

function categorySqlCondition(column: Prisma.Sql, category: PublicSearchOptions["category"]): Prisma.Sql {
  if (!category || category === "all") return Prisma.empty;
  const normalizedColumn = Prisma.sql`public.normalize_search_text(${column})`;
  const aliases = getSearchCategoryNormalizedAliases(category);
  return Prisma.sql`AND ${normalizedColumn} IN (${Prisma.join(
    aliases.map((alias) => Prisma.sql`${alias}`),
    ", ",
  )})`;
}

function mapVisual(value: unknown, fallback: VisualIcon): VisualIcon {
  const text = String(value ?? "").toLowerCase();
  if (/chat|support|گفت|چت|پیام/.test(text)) return "chat";
  if (/box|physical|hardware|gadget|جعبه|فیزیکی|گجت/.test(text)) return "box";
  if (/code|api|developer|کد|برنامه/.test(text)) return "code";
  if (/grid|dashboard|داشبورد/.test(text)) return "grid";
  if (/card|profile|کارت/.test(text)) return "cards";
  return fallback;
}

function iso(date: Date | null | undefined): string {
  return (date ?? new Date(0)).toISOString();
}

function normalizeReception(createdAt: Date, popularity: number): SearchableItem["reception"] {
  const ageDays = Math.max(0, (Date.now() - createdAt.getTime()) / 86_400_000);
  if (ageDays <= 14) return "new";
  if (popularity >= 20) return "popular";
  if (popularity >= 5) return "trending";
  return undefined;
}

function isIranianMetadata(meta: AnyJson): boolean {
  if (asBoolean(meta.isIranian) || asBoolean(meta.iranian)) return true;
  const country = asString(meta.originCountry ?? meta.country ?? meta.countryCode).toLowerCase();
  return ["iran", "ir", "ایران", "iranian"].includes(country);
}

function normalizedContentType(options: PublicSearchOptions): CandidateKind | "all" {
  const raw = options.type ?? options.content ?? options.kind ?? "all";
  return raw === "products" || raw === "ideas" || raw === "campaigns" ? raw : "all";
}

function binaryMatches(actual: boolean, filter: string | undefined) {
  return !filter || filter === "all" || (filter === "yes" ? actual : !actual);
}

function matchesFilters(item: SearchableItem, options: PublicSearchOptions): boolean {
  const contentType = normalizedContentType(options);
  const kind = item.kind as CandidateKind;
  if (contentType !== "all" && kind !== contentType) return false;
  if (options.category && options.category !== "all" && item.category !== options.category) return false;

  if (contentType === "products") {
    if (options.iranian === "1" && !item.isIranian) return false;
    if (options.free === "1" && !item.isFree) return false;
    if (options.trial === "1" && !item.hasTrial) return false;
  }

  if (contentType === "ideas") {
    if (options.idea_stage && options.idea_stage !== "all" && item.ideaStage !== options.idea_stage) return false;
    if (options.idea_preview && options.idea_preview !== "all" && item.ideaPreview !== options.idea_preview) return false;
    if (!binaryMatches(Boolean(item.isTestable), options.idea_testable)) return false;
    if (options.idea_collaboration === "open" && !item.isCollaborationOpen) return false;
    if (options.idea_collaboration === "interest" && !item.isInterestOnly) return false;
    if (options.idea_risk && options.idea_risk !== "all" && item.riskType !== options.idea_risk) return false;
    if (options.reward_type && options.reward_type !== "all" && item.rewardType !== options.reward_type) return false;
  }

  if (contentType === "campaigns") {
    if (options.campaign_status && options.campaign_status !== "all" && item.campaignStatus !== options.campaign_status) return false;
    if (options.campaign_funding && options.campaign_funding !== "all" && item.fundingLevel !== options.campaign_funding) return false;
    if (options.campaign_delivery && options.campaign_delivery !== "all" && item.deliveryTime !== options.campaign_delivery) return false;
    if (options.campaign_trust && options.campaign_trust !== "all" && item.trustLevel !== options.campaign_trust) return false;
    if (!binaryMatches(Boolean(item.hasDelay), options.delayed)) return false;
    if (options.reward_type && options.reward_type !== "all" && item.rewardType !== options.reward_type) return false;
  }

  if (contentType === "all") {
    if (options.status_group && options.status_group !== "all" && item.statusGroup !== options.status_group) return false;
    if (options.access_type && options.access_type !== "all" && item.accessType !== options.access_type) return false;
    if (options.reception && options.reception !== "all" && item.reception !== options.reception) return false;
    if (options.reward_type && options.reward_type !== "all" && item.rewardType !== options.reward_type) return false;
  }
  return true;
}

function candidateOrder(sort: PublicSearchOptions["sort"], hasQuery: boolean) {
  if (sort === "views") return Prisma.sql`views DESC, sort_date DESC, id ASC`;
  if (sort === "growth") return Prisma.sql`growth DESC, sort_date DESC, id ASC`;
  if (sort === "popular") return Prisma.sql`popularity DESC, sort_date DESC, id ASC`;
  if (sort === "newest") return Prisma.sql`sort_date DESC, id ASC`;
  if (hasQuery) return Prisma.sql`relevance DESC, popularity DESC, sort_date DESC, id ASC`;
  return Prisma.sql`sort_date DESC, popularity DESC, id ASC`;
}

function allSearchTermsMatch(column: Prisma.Sql, terms: string[]) {
  if (!terms.length) return Prisma.sql`FALSE`;
  return Prisma.sql`(${Prisma.join(
    terms.map((term) => Prisma.sql`${column} LIKE ${`%${term}%`}`),
    " AND ",
  )})`;
}

async function candidateRows(options: PublicSearchOptions, offset: number, take: number) {
  const q = normalizePublicSearchText(options.q);
  const qContains = `%${q}%`;
  const qPrefix = `${q}%`;
  const terms = publicSearchTokens(q);
  const contentType = normalizedContentType(options);
  const kindCondition = contentType === "all" ? Prisma.empty : Prisma.sql`AND kind = ${contentType}`;
  const queryCondition = q ? Prisma.sql`AND matches_query` : Prisma.empty;
  const order = candidateOrder(options.sort, Boolean(q));
  const fuzzyEnabled = q.length >= 3;
  const productCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(p.category, p.metadata ->> 'category', p.kind, '')`,
    options.category,
  );
  const needCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(n.category, n.metadata ->> 'category', '')`,
    options.category,
  );
  const campaignCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(c.metadata ->> 'category', c.metadata ->> 'contentCategory', cp.category, cn.category, '')`,
    options.category,
  );

  const productTerms = allSearchTermsMatch(Prisma.sql`p.search_text_normalized`, terms);
  const needTerms = allSearchTermsMatch(Prisma.sql`n.search_text_normalized`, terms);
  const campaignTerms = allSearchTermsMatch(Prisma.sql`c.search_text_normalized`, terms);

  return prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
    WITH combined AS (
      SELECT
        'products'::text AS kind,
        p.id,
        COALESCE(p."publishedAt", p."createdAt") AS sort_date,
        p."viewCount"::double precision AS views,
        (p."followCount" + p."saveCount")::double precision AS growth,
        (p."reactionCount" + p."saveCount" + p."followCount")::double precision AS popularity,
        CASE
          WHEN ${q} = '' THEN 0
          WHEN p.search_title_normalized = ${q} THEN 1400
          WHEN p.search_title_normalized LIKE ${qPrefix} THEN 1100
          WHEN p.search_title_normalized LIKE ${qContains} THEN 900
          ELSE
            (CASE WHEN p.search_text_normalized LIKE ${qContains} THEN 520 ELSE 0 END) +
            (CASE WHEN ${productTerms} THEN 340 ELSE 0 END) +
            (ts_rank(p.search_document, websearch_to_tsquery('simple', ${q})) * 320) +
            GREATEST(
              similarity(p.search_title_normalized, ${q}) * 260,
              word_similarity(${q}, p.search_text_normalized) * 190
            )
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE p.search_document @@ websearch_to_tsquery('simple', ${q})
            OR p.search_title_normalized LIKE ${qContains}
            OR p.search_text_normalized LIKE ${qContains}
            OR ${productTerms}
            OR (${fuzzyEnabled} AND (
              p.search_title_normalized % ${q}
              OR p.search_text_normalized % ${q}
              OR p.search_text_normalized %> ${q}
            ))
        END AS matches_query
      FROM products p
      WHERE p.status::text IN ${PUBLIC_STATUS_TEXT}
        ${productCategoryCondition}

      UNION ALL

      SELECT
        'ideas'::text AS kind,
        n.id,
        COALESCE(n."publishedAt", n."createdAt") AS sort_date,
        (n."wantsCount" + n."followerCount")::double precision AS views,
        (n."testersCount" + n."willingToPayCount")::double precision AS growth,
        (n."wantsCount" + n."testersCount" + n."willingToPayCount")::double precision AS popularity,
        CASE
          WHEN ${q} = '' THEN 0
          WHEN n.search_title_normalized = ${q} THEN 1400
          WHEN n.search_title_normalized LIKE ${qPrefix} THEN 1100
          WHEN n.search_title_normalized LIKE ${qContains} THEN 900
          ELSE
            (CASE WHEN n.search_text_normalized LIKE ${qContains} THEN 520 ELSE 0 END) +
            (CASE WHEN ${needTerms} THEN 340 ELSE 0 END) +
            (ts_rank(n.search_document, websearch_to_tsquery('simple', ${q})) * 320) +
            GREATEST(
              similarity(n.search_title_normalized, ${q}) * 260,
              word_similarity(${q}, n.search_text_normalized) * 190
            )
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE n.search_document @@ websearch_to_tsquery('simple', ${q})
            OR n.search_title_normalized LIKE ${qContains}
            OR n.search_text_normalized LIKE ${qContains}
            OR ${needTerms}
            OR (${fuzzyEnabled} AND (
              n.search_title_normalized % ${q}
              OR n.search_text_normalized % ${q}
              OR n.search_text_normalized %> ${q}
            ))
        END AS matches_query
      FROM needs n
      WHERE n.status::text IN ${PUBLIC_STATUS_TEXT}
        ${needCategoryCondition}

      UNION ALL

      SELECT
        'campaigns'::text AS kind,
        c.id,
        COALESCE(c."publishedAt", c."createdAt") AS sort_date,
        c."supporterCount"::double precision AS views,
        CASE WHEN COALESCE(c."targetAmount", 0) > 0
          THEN LEAST(100, ROUND((c."currentAmount"::numeric / c."targetAmount") * 100))
          ELSE 0 END::double precision AS growth,
        (c."supporterCount" + ROUND(c."currentAmount"::numeric / 100000))::double precision AS popularity,
        CASE
          WHEN ${q} = '' THEN 0
          WHEN c.search_title_normalized = ${q} THEN 1400
          WHEN c.search_title_normalized LIKE ${qPrefix} THEN 1100
          WHEN c.search_title_normalized LIKE ${qContains} THEN 900
          ELSE
            (CASE WHEN c.search_text_normalized LIKE ${qContains} THEN 520 ELSE 0 END) +
            (CASE WHEN ${campaignTerms} THEN 340 ELSE 0 END) +
            (ts_rank(c.search_document, websearch_to_tsquery('simple', ${q})) * 320) +
            GREATEST(
              similarity(c.search_title_normalized, ${q}) * 260,
              word_similarity(${q}, c.search_text_normalized) * 190
            )
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE c.search_document @@ websearch_to_tsquery('simple', ${q})
            OR c.search_title_normalized LIKE ${qContains}
            OR c.search_text_normalized LIKE ${qContains}
            OR ${campaignTerms}
            OR (${fuzzyEnabled} AND (
              c.search_title_normalized % ${q}
              OR c.search_text_normalized % ${q}
              OR c.search_text_normalized %> ${q}
            ))
        END AS matches_query
      FROM campaigns c
      LEFT JOIN products cp ON cp.id = c."productId"
      LEFT JOIN needs cn ON cn.id = c."needId"
      WHERE c.status::text IN ${PUBLIC_STATUS_TEXT}
        ${campaignCategoryCondition}
    )
    SELECT kind, id
    FROM combined
    WHERE TRUE ${kindCondition} ${queryCondition}
    ORDER BY ${order}
    OFFSET ${offset}
    LIMIT ${take}
  `);
}

async function candidateTotals(options: PublicSearchOptions) {
  const q = normalizePublicSearchText(options.q);
  const qContains = `%${q}%`;
  const terms = publicSearchTokens(q);
  const fuzzyEnabled = q.length >= 3;
  const productCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(p.category, p.metadata ->> 'category', p.kind, '')`,
    options.category,
  );
  const needCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(n.category, n.metadata ->> 'category', '')`,
    options.category,
  );
  const campaignCategoryCondition = categorySqlCondition(
    Prisma.sql`COALESCE(c.metadata ->> 'category', c.metadata ->> 'contentCategory', cp.category, cn.category, '')`,
    options.category,
  );
  const productTerms = allSearchTermsMatch(Prisma.sql`p.search_text_normalized`, terms);
  const needTerms = allSearchTermsMatch(Prisma.sql`n.search_text_normalized`, terms);
  const campaignTerms = allSearchTermsMatch(Prisma.sql`c.search_text_normalized`, terms);

  const rows = await prisma.$queryRaw<CandidateTotalRow[]>(Prisma.sql`
    SELECT kind, COUNT(*)::integer AS count
    FROM (
      SELECT 'products'::text AS kind
      FROM products p
      WHERE p.status::text IN ${PUBLIC_STATUS_TEXT}
        ${productCategoryCondition}
        AND (
          ${q} = ''
          OR p.search_document @@ websearch_to_tsquery('simple', ${q})
          OR p.search_title_normalized LIKE ${qContains}
          OR p.search_text_normalized LIKE ${qContains}
          OR ${productTerms}
          OR (${fuzzyEnabled} AND (
            p.search_title_normalized % ${q}
            OR p.search_text_normalized % ${q}
            OR p.search_text_normalized %> ${q}
          ))
        )

      UNION ALL

      SELECT 'ideas'::text AS kind
      FROM needs n
      WHERE n.status::text IN ${PUBLIC_STATUS_TEXT}
        ${needCategoryCondition}
        AND (
          ${q} = ''
          OR n.search_document @@ websearch_to_tsquery('simple', ${q})
          OR n.search_title_normalized LIKE ${qContains}
          OR n.search_text_normalized LIKE ${qContains}
          OR ${needTerms}
          OR (${fuzzyEnabled} AND (
            n.search_title_normalized % ${q}
            OR n.search_text_normalized % ${q}
            OR n.search_text_normalized %> ${q}
          ))
        )

      UNION ALL

      SELECT 'campaigns'::text AS kind
      FROM campaigns c
      LEFT JOIN products cp ON cp.id = c."productId"
      LEFT JOIN needs cn ON cn.id = c."needId"
      WHERE c.status::text IN ${PUBLIC_STATUS_TEXT}
        ${campaignCategoryCondition}
        AND (
          ${q} = ''
          OR c.search_document @@ websearch_to_tsquery('simple', ${q})
          OR c.search_title_normalized LIKE ${qContains}
          OR c.search_text_normalized LIKE ${qContains}
          OR ${campaignTerms}
          OR (${fuzzyEnabled} AND (
            c.search_title_normalized % ${q}
            OR c.search_text_normalized % ${q}
            OR c.search_text_normalized %> ${q}
          ))
        )
    ) searchable
    GROUP BY kind
  `);

  const byKind = new Map(rows.map((row) => [row.kind, Number(row.count)]));
  const products = byKind.get("products") ?? 0;
  const ideas = byKind.get("ideas") ?? 0;
  const campaigns = byKind.get("campaigns") ?? 0;
  return { products, ideas, campaigns, all: products + ideas + campaigns };
}


async function resolveSearchCandidatePublishers(input: {
  productIds: string[];
  needIds: string[];
  campaignIds: string[];
}) {
  const [productOwners, needOwners, campaignOwners] = await Promise.all([
    input.productIds.length
      ? prisma.product.findMany({
          where: { id: { in: input.productIds } },
          select: { id: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[search] product publisher ownership unavailable; omitting badge enrichment", error);
          return [];
        })
      : Promise.resolve([]),
    input.needIds.length
      ? prisma.need.findMany({
          where: { id: { in: input.needIds } },
          select: { id: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[search] need publisher ownership unavailable; omitting badge enrichment", error);
          return [];
        })
      : Promise.resolve([]),
    input.campaignIds.length
      ? prisma.campaign.findMany({
          where: { id: { in: input.campaignIds } },
          select: { id: true, ownerWorkspaceId: true },
        }).catch((error) => {
          console.error("[search] campaign publisher ownership unavailable; omitting badge enrichment", error);
          return [];
        })
      : Promise.resolve([]),
  ]);

  const ownerByCandidate = new Map<string, string>();
  for (const row of productOwners) if (row.ownerWorkspaceId) ownerByCandidate.set(`products:${row.id}`, row.ownerWorkspaceId);
  for (const row of needOwners) if (row.ownerWorkspaceId) ownerByCandidate.set(`ideas:${row.id}`, row.ownerWorkspaceId);
  for (const row of campaignOwners) if (row.ownerWorkspaceId) ownerByCandidate.set(`campaigns:${row.id}`, row.ownerWorkspaceId);

  const workspaceIds = [...new Set(ownerByCandidate.values())];
  if (!workspaceIds.length) return new Map<string, PublicPublisherSummary>();
  const identities = await resolvePublisherIdentities(workspaceIds).catch((error) => {
    console.error("[search] publisher identity enrichment failed closed", error);
    return new Map();
  });

  const result = new Map<string, PublicPublisherSummary>();
  for (const [candidate, workspaceId] of ownerByCandidate) {
    const identity = identities.get(workspaceId);
    if (identity) result.set(candidate, toPublicPublisherSummary(identity));
  }
  return result;
}

async function hydrateCandidates(candidates: CandidateRow[]): Promise<SearchableItem[]> {
  if (!candidates.length) return [];
  const productIds = candidates.filter((row) => row.kind === "products").map((row) => row.id);
  const needIds = candidates.filter((row) => row.kind === "ideas").map((row) => row.id);
  const campaignIds = candidates.filter((row) => row.kind === "campaigns").map((row) => row.id);

  const [products, needs, campaigns, publishers] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: productIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      select: publicSearchProductSelect,
    }),
    prisma.need.findMany({
      where: { id: { in: needIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      select: publicSearchNeedSelect,
    }),
    prisma.campaign.findMany({
      where: { id: { in: campaignIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      select: publicSearchCampaignSelect,
    }),
    resolveSearchCandidatePublishers({ productIds, needIds, campaignIds }),
  ]);

  const itemMap = new Map<string, SearchableItem>();
  for (const p of products) {
    const meta = asObject(p.metadata);
    const tags = asStringArray(p.tags).length ? asStringArray(p.tags) : asStringArray(meta.tags);
    const comments = p._count.discussions;
    const popularity = p.reactionCount + p.saveCount + p.followCount + comments;
    const iranian = isIranianMetadata(meta);
    const free = p.priceType === "free" || p.priceAmount === 0;
    const trial = asBoolean(meta.hasTrial);
    const lifecycleStage = normalizeProductLifecycleStage(p.stage ?? meta.stage);
    const hasDemo = Boolean(p.demoUrl);
    const accessType: SearchableItem["accessType"] = free ? "free" : trial ? "trial" : hasDemo ? "demo" : iranian ? "iranian" : undefined;
    const imageUrl = firstMediaUrl(p.coverImage) ?? firstMediaUrl(p.gallery) ?? firstMediaUrl(meta.coverImage ?? meta.cover ?? meta.image);
    itemMap.set(`products:${p.id}`, {
      id: p.slug,
      kind: "products",
      title: p.title,
      subtitle: compactLabel(p.tagline ?? p.category, "محصول رواج"),
      description: searchExcerpt(p.description, p.tagline ?? ""),
      imageUrl,
      imageAlt: `کاور ${p.title}`,
      category: mapCategory(resolveProductDiscoveryKind(p.kind ?? meta.kind, p.category ?? meta.category)),
      tags,
      keywords: [p.title, p.tagline, p.description, p.category, p.creatorName, ...tags].filter(Boolean).map(String),
      priceLabel: p.priceLabel ?? (p.priceAmount ? p.priceAmount.toLocaleString("fa-IR") : ""),
      views: p.viewCount,
      comments,
      growth: p.followCount + p.saveCount,
      popularity,
      createdAt: iso(p.publishedAt ?? p.createdAt),
      isVerified: p.creator?.creator?.verification === "verified" || ["verified", "approved"].includes(p.creator?.creator?.status ?? ""),
      isFeatured: asBoolean(meta.isFeatured ?? meta.featured),
      isIranian: iranian,
      isFree: free,
      hasTrial: trial,
      publisher: publishers.get(`products:${p.id}`) ?? null,
      stage: lifecycleStage,
      statusGroup: productSearchStatusGroup(lifecycleStage, hasDemo),
      accessType,
      reception: normalizeReception(p.createdAt, popularity),
      visual: { from: "from-violet-700", to: "to-purple-500", icon: mapVisual(resolveProductDiscoveryKind(p.kind ?? meta.kind, p.category ?? meta.category), "check") },
    });
  }

  for (const n of needs) {
    const meta = asObject(n.metadata);
    const tags = asStringArray(meta.tags);
    const comments = n._count.discussions;
    const popularity = n.wantsCount + n.testersCount + n.willingToPayCount + comments;
    const stage = normalizeIdeaStage(n.stage ?? meta.stage ?? meta.ideaMaturity);
    const hasDemo = Boolean(n.demoUrl) || asBoolean(meta.hasDemo);
    const hasMockup = asBoolean(meta.hasMockup) || stage === "mockup";
    const hasPrototype = asBoolean(meta.hasPrototype) || stage === "prototype" || stage === "testable" || stage === "launch";
    const isTestable = asBoolean(meta.isTestable) || n.testersCount > 0 || hasDemo || stage === "testable" || stage === "launch";
    const isCampaignable = asBoolean(meta.isCampaignable) || n.willingToPayCount > 0 || n.collectedAmount > 0 || stage === "launch";
    const isCollaborationOpen = asBoolean(meta.isCollaborationOpen ?? meta.openToCollaboration ?? meta.allowCollaboration);
    const ideaPreview = hasDemo ? "demo" : hasMockup ? "mockup" : hasPrototype ? "prototype" : undefined;
    const riskType = validValue(meta.riskType, ["time", "technical", "production", "license", "delivery"] as const);
    const rewardType = validValue(meta.rewardType, ["discount", "credit", "early_access", "free_usage", "special_version"] as const);
    const iranian = isIranianMetadata(meta);
    const imageUrl = firstMediaUrl(meta.coverImage ?? meta.cover ?? meta.image ?? meta.gallery ?? meta.media);
    itemMap.set(`ideas:${n.id}`, {
      id: n.slug,
      kind: "ideas",
      title: n.title,
      subtitle: compactLabel(n.category ?? n.audience, "نیاز کاربران"),
      description: searchExcerpt(n.description, n.problem ?? n.currentSolution ?? ""),
      imageUrl,
      imageAlt: `کاور ${n.title}`,
      category: mapCategory(n.category ?? n.stage),
      tags,
      keywords: [n.title, n.description, n.category, n.audience, n.problem, n.solution, ...tags].filter(Boolean).map(String),
      priceLabel: n.collectedAmount ? n.collectedAmount.toLocaleString("fa-IR") : "",
      views: n.wantsCount + n.followerCount,
      comments,
      growth: n.testersCount + n.willingToPayCount,
      popularity,
      createdAt: iso(n.publishedAt ?? n.createdAt),
      isVerified: n.author?.creator?.verification === "verified" || ["verified", "approved"].includes(n.author?.creator?.status ?? ""),
      isFeatured: asBoolean(meta.isFeatured ?? meta.featured),
      isIranian: iranian,
      hasTrial: asBoolean(meta.hasTrial),
      publisher: publishers.get(`ideas:${n.id}`) ?? null,
      ideaStage: stage ?? "raw",
      ideaPreview,
      hasDemo,
      hasMockup,
      hasPrototype,
      isTestable,
      isCampaignable,
      isCollaborationOpen,
      isInterestOnly: (!stage || stage === "raw") && !hasDemo && !n.readinessScore,
      riskType,
      rewardType,
      rewardLabel: asString(meta.rewardLabel),
      interestedCount: n.wantsCount,
      testerCount: n.testersCount,
      willingToPayCount: n.willingToPayCount,
      statusGroup: isTestable ? "testable" : "ready",
      accessType: hasDemo ? "demo" : iranian ? "iranian" : undefined,
      reception: normalizeReception(n.createdAt, popularity),
      visual: { from: "from-emerald-500", to: "to-violet-500", icon: mapVisual(n.category, "rhino") },
    });
  }

  for (const c of campaigns) {
    const meta = asObject(c.metadata);
    const tags = asStringArray(meta.tags);
    const comments = c._count.discussions;
    const goal = c.targetAmount ?? asNumber(meta.goal, 0);
    const raised = c.currentAmount ?? 0;
    const percent = goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
    const popularity = c.supporterCount + comments + Math.round(raised / 100_000);
    const fundingLevel: SearchableItem["fundingLevel"] = percent >= 100 ? "completed" : percent >= 75 ? "near_goal" : percent > 0 ? "growing" : "new";
    const lifecycle = asString(c.lifecycleStatus, "building").toLowerCase();
    const campaignStatus: SearchableItem["campaignStatus"] = lifecycle === "delivered"
      ? "delivered"
      : lifecycle === "successful" || lifecycle === "settled"
        ? "successful"
        : lifecycle === "ended" || lifecycle === "failed" || lifecycle === "removed"
          ? "ended"
          : lifecycle === "active" || lifecycle === "collecting"
            ? "active"
            : "building";
    const deliveryBase = c.publishedAt ?? c.createdAt;
    const deliveryDays = c.deliveryDate ? Math.ceil((c.deliveryDate.getTime() - deliveryBase.getTime()) / 86_400_000) : null;
    const deliveryTime: SearchableItem["deliveryTime"] = deliveryDays == null ? undefined : deliveryDays <= 30 ? "lt_1m" : deliveryDays <= 90 ? "1_3m" : "gt_3m";
    const creatorProfile = c.creator?.creator;
    const trustLevel: SearchableItem["trustLevel"] = asBoolean(meta.stagedSettlement ?? meta.milestoneSettlement)
      ? "staged_settlement"
      : Boolean(meta.contractId ?? meta.contractSignedAt ?? meta.hasContract)
        ? "contracted"
        : creatorProfile?.verification === "verified" || creatorProfile?.status === "approved"
          ? "verified_creator"
          : "reviewed";
    const hasDelay = Boolean(c.deliveryDate && c.deliveryDate.getTime() < Date.now() && campaignStatus !== "delivered");
    const rewardType = validValue(meta.rewardType, ["discount", "credit", "early_access", "free_usage", "special_version"] as const);
    const iranian = isIranianMetadata(meta);
    const hasTrial = asBoolean(meta.hasTrial);
    const hasDemo = Boolean(meta.demoUrl);
    const accessType: SearchableItem["accessType"] = hasTrial ? "trial" : hasDemo ? "demo" : iranian ? "iranian" : undefined;
    const campaignCover = c.mediaItems.find((item) => item.role === "cover" && item.type === "image")?.url
      ?? c.mediaItems.find((item) => item.type === "image")?.url
      ?? c.mediaItems.find((item) => item.posterUrl)?.posterUrl
      ?? firstMediaUrl(meta.coverImage ?? meta.cover ?? meta.image ?? meta.posterUrl);
    const productMeta = asObject(c.product?.metadata);
    const imageUrl = campaignCover
      ?? firstMediaUrl(c.product?.coverImage)
      ?? firstMediaUrl(c.product?.gallery)
      ?? firstMediaUrl(productMeta.coverImage ?? productMeta.cover ?? productMeta.image);
    const campaignCategory = meta.category ?? meta.contentCategory ?? c.product?.category ?? c.need?.category;
    itemMap.set(`campaigns:${c.id}`, {
      id: c.slug,
      kind: "campaigns",
      title: c.title,
      subtitle: compactLabel(c.type, "همراهی رواج"),
      description: searchExcerpt(c.summary, c.description ?? ""),
      imageUrl,
      imageAlt: `کاور ${c.title}`,
      category: mapCategory(campaignCategory),
      tags,
      keywords: [c.title, c.summary, c.description, campaignCategory, c.type, ...tags].filter(Boolean).map(String),
      priceLabel: raised ? raised.toLocaleString("fa-IR") : "",
      views: c.supporterCount + comments,
      comments,
      growth: percent,
      popularity,
      createdAt: iso(c.publishedAt ?? c.createdAt),
      publisher: publishers.get(`campaigns:${c.id}`) ?? null,
      isVerified: creatorProfile?.verification === "verified" || ["verified", "approved"].includes(creatorProfile?.status ?? ""),
      isFeatured: asBoolean(meta.isFeatured ?? meta.featured),
      isIranian: iranian,
      hasTrial,
      campaignStatus,
      fundingLevel,
      fundingPercent: percent,
      progressPercent: percent,
      raisedAmount: raised,
      targetAmount: goal,
      supporters: c.supporterCount,
      backers: c.supporterCount,
      deliveryTime,
      trustLevel,
      hasDelay,
      rewardType,
      statusGroup: campaignStatus === "building" ? "building" : campaignStatus === "delivered" || campaignStatus === "ended" ? "delivered" : "funding",
      accessType,
      reception: normalizeReception(c.createdAt, popularity),
      visual: { from: "from-orange-400", to: "to-violet-500", icon: mapVisual(campaignCategory ?? c.type, "box") },
    });
  }

  return candidates.map((row) => itemMap.get(`${row.kind}:${row.id}`)).filter((item): item is SearchableItem => Boolean(item));
}

async function loadPublicSearchPage(options: PublicSearchOptions = {}): Promise<PublicSearchPage> {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(100, Math.max(10, Math.floor(options.pageSize ?? 60)));
  const wantedStart = (page - 1) * pageSize;
  const wantedEnd = wantedStart + pageSize + 1;
  const chunkSize = Math.max(120, pageSize * 3);
  let sourceOffset = 0;
  let exhausted = false;
  const matching: SearchableItem[] = [];

  // Read bounded global chunks and stop as soon as this requested filtered page
  // is complete. This avoids loading whole public tables into Node memory.
  while (!exhausted && matching.length < wantedEnd) {
    const candidates = await candidateRows(options, sourceOffset, chunkSize);
    sourceOffset += candidates.length;
    exhausted = candidates.length < chunkSize;
    const hydrated = await hydrateCandidates(candidates);
    matching.push(...hydrated.filter((item) => matchesFilters(item, options)));
  }

  // Type pills are query-aware. Advanced filters are intentionally applied
  // after hydration, but the displayed search totals no longer show unrelated
  // global content when a query is active.
  const totals = await candidateTotals(options);
  return {
    items: matching.slice(wantedStart, wantedStart + pageSize),
    page,
    pageSize,
    hasMore: matching.length > wantedStart + pageSize || !exhausted,
    totals,
  };
}

export async function dbListPublicSearchPage(options: PublicSearchOptions = {}) {
  return loadPublicSearchPage(options);
}

export async function dbListPublicSearchItems(): Promise<SearchableItem[]> {
  return (await loadPublicSearchPage({ page: 1, pageSize: 100 })).items;
}
