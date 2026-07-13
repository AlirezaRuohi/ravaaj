import { Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SearchableItem, SearchParamsShape } from "@/lib/search-types";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];
const PUBLIC_STATUS_TEXT = Prisma.sql`('approved', 'published')`;

type AnyJson = Record<string, unknown>;
type SearchCategory = Exclude<SearchableItem["category"], "all">;
type VisualIcon = SearchableItem["visual"]["icon"];
type CandidateKind = "products" | "ideas" | "campaigns";
type CandidateRow = { kind: CandidateKind; id: string };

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

function validValue<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  const normalized = asString(value);
  return allowed.includes(normalized as T) ? (normalized as T) : undefined;
}

function mapCategory(value: unknown): SearchCategory {
  const text = String(value ?? "").trim().toLowerCase().replace(/[\s_]+/g, "-");
  const aliases: Record<string, SearchCategory> = {
    app: "apps", apps: "apps", mobile: "apps", "mobile-app": "apps", "اپ": "apps", "اپلیکیشن": "apps", "موبایل": "apps",
    web: "websites", website: "websites", websites: "websites", site: "websites", saas: "websites", "وب": "websites", "وب‌سایت": "websites", "سایت": "websites",
    physical: "physical", hardware: "physical", gadget: "physical", goods: "physical", "فیزیکی": "physical", "محصول-فیزیکی": "physical", "سخت‌افزار": "physical", "گجت": "physical", "کالا": "physical",
    ai: "ai", artificialintelligence: "ai", "artificial-intelligence": "ai", "هوش-مصنوعی": "ai", "هوش‌مصنوعی": "ai",
    tool: "tools", tools: "tools", utility: "tools", "ابزار": "tools",
  };
  if (aliases[text]) return aliases[text];
  return "tools";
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

  if (contentType === "products") {
    if (options.category && options.category !== "all" && item.category !== options.category) return false;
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

async function candidateRows(options: PublicSearchOptions, offset: number, take: number) {
  const q = asString(options.q).toLowerCase();
  const qContains = `%${q}%`;
  const qPrefix = `${q}%`;
  const contentType = normalizedContentType(options);
  const kindCondition = contentType === "all" ? Prisma.empty : Prisma.sql`AND kind = ${contentType}`;
  const queryCondition = q ? Prisma.sql`AND matches_query` : Prisma.empty;
  const order = candidateOrder(options.sort, Boolean(q));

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
          WHEN LOWER(p.title) = ${q} THEN 1000
          WHEN LOWER(p.title) LIKE ${qPrefix} THEN 700
          WHEN LOWER(p.title) LIKE ${qContains} THEN 500
          ELSE 100 + (ts_rank(p.search_document, websearch_to_tsquery('simple', ${q})) * 100)
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE p.search_document @@ websearch_to_tsquery('simple', ${q})
            OR LOWER(p.title) LIKE ${qContains}
            OR LOWER(p.slug) LIKE ${qContains}
        END AS matches_query
      FROM products p
      WHERE p.status::text IN ${PUBLIC_STATUS_TEXT}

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
          WHEN LOWER(n.title) = ${q} THEN 1000
          WHEN LOWER(n.title) LIKE ${qPrefix} THEN 700
          WHEN LOWER(n.title) LIKE ${qContains} THEN 500
          ELSE 100 + (ts_rank(n.search_document, websearch_to_tsquery('simple', ${q})) * 100)
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE n.search_document @@ websearch_to_tsquery('simple', ${q})
            OR LOWER(n.title) LIKE ${qContains}
            OR LOWER(n.slug) LIKE ${qContains}
        END AS matches_query
      FROM needs n
      WHERE n.status::text IN ${PUBLIC_STATUS_TEXT}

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
          WHEN LOWER(c.title) = ${q} THEN 1000
          WHEN LOWER(c.title) LIKE ${qPrefix} THEN 700
          WHEN LOWER(c.title) LIKE ${qContains} THEN 500
          ELSE 100 + (ts_rank(c.search_document, websearch_to_tsquery('simple', ${q})) * 100)
        END::double precision AS relevance,
        CASE
          WHEN ${q} = '' THEN TRUE
          ELSE c.search_document @@ websearch_to_tsquery('simple', ${q})
            OR LOWER(c.title) LIKE ${qContains}
            OR LOWER(c.slug) LIKE ${qContains}
        END AS matches_query
      FROM campaigns c
      WHERE c.status::text IN ${PUBLIC_STATUS_TEXT}
    )
    SELECT kind, id
    FROM combined
    WHERE TRUE ${kindCondition} ${queryCondition}
    ORDER BY ${order}
    OFFSET ${offset}
    LIMIT ${take}
  `);
}

async function hydrateCandidates(candidates: CandidateRow[]): Promise<SearchableItem[]> {
  if (!candidates.length) return [];
  const productIds = candidates.filter((row) => row.kind === "products").map((row) => row.id);
  const needIds = candidates.filter((row) => row.kind === "ideas").map((row) => row.id);
  const campaignIds = candidates.filter((row) => row.kind === "campaigns").map((row) => row.id);

  const [products, needs, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { id: { in: productIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      include: { creator: { select: { creator: { select: { status: true, verification: true } } } }, _count: { select: { discussions: true } } },
    }),
    prisma.need.findMany({
      where: { id: { in: needIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      include: { author: { select: { creator: { select: { status: true, verification: true } } } }, _count: { select: { discussions: true } } },
    }),
    prisma.campaign.findMany({
      where: { id: { in: campaignIds }, status: { in: PUBLIC_REVIEW_STATUSES } },
      include: {
        creator: { select: { creator: { select: { status: true, verification: true, trustLevel: true } } } },
        _count: { select: { discussions: true } },
      },
    }),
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
    const stageText = asString(p.stage ?? meta.stage).toLowerCase();
    const testable = /test|demo|prototype|تست|دمو|نمونه/.test(stageText);
    const accessType: SearchableItem["accessType"] = free ? "free" : trial ? "trial" : p.demoUrl ? "demo" : iranian ? "iranian" : undefined;
    itemMap.set(`products:${p.id}`, {
      id: p.slug,
      kind: "products",
      title: p.title,
      subtitle: p.tagline ?? p.category ?? "محصول رواج",
      description: p.description ?? p.tagline ?? "",
      category: mapCategory(p.kind ?? p.category ?? meta.kind ?? meta.category),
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
      statusGroup: testable ? "testable" : "ready",
      accessType,
      reception: normalizeReception(p.createdAt, popularity),
      visual: { from: "from-violet-700", to: "to-purple-500", icon: mapVisual(p.kind ?? p.category, "check") },
    });
  }

  for (const n of needs) {
    const meta = asObject(n.metadata);
    const tags = asStringArray(meta.tags);
    const comments = n._count.discussions;
    const popularity = n.wantsCount + n.testersCount + n.willingToPayCount + comments;
    const stage = validValue(n.stage ?? meta.stage, ["raw", "mockup", "prototype", "testable", "launch"] as const);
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
    itemMap.set(`ideas:${n.id}`, {
      id: n.slug,
      kind: "ideas",
      title: n.title,
      subtitle: n.category ?? n.audience ?? "نیاز کاربران",
      description: n.description,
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
      ideaStage: stage ?? "raw",
      ideaPreview,
      hasDemo,
      hasMockup,
      hasPrototype,
      isTestable,
      isCampaignable,
      isCollaborationOpen,
      isInterestOnly: !n.stage && !n.solution && !n.demoUrl && !n.readinessScore,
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
    itemMap.set(`campaigns:${c.id}`, {
      id: c.slug,
      kind: "campaigns",
      title: c.title,
      subtitle: c.summary ?? c.type ?? "همراهی رواج",
      description: c.description ?? c.summary ?? "",
      category: mapCategory(c.type ?? meta.category),
      tags,
      keywords: [c.title, c.summary, c.description, c.type, ...tags].filter(Boolean).map(String),
      priceLabel: raised ? raised.toLocaleString("fa-IR") : "",
      views: c.supporterCount + comments,
      comments,
      growth: percent,
      popularity,
      createdAt: iso(c.publishedAt ?? c.createdAt),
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
      visual: { from: "from-orange-400", to: "to-violet-500", icon: mapVisual(c.type ?? meta.category, "box") },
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

  const [productTotal, needTotal, campaignTotal] = await Promise.all([
    prisma.product.count({ where: { status: { in: PUBLIC_REVIEW_STATUSES } } }),
    prisma.need.count({ where: { status: { in: PUBLIC_REVIEW_STATUSES } } }),
    prisma.campaign.count({ where: { status: { in: PUBLIC_REVIEW_STATUSES } } }),
  ]);
  const totals = { products: productTotal, ideas: needTotal, campaigns: campaignTotal, all: productTotal + needTotal + campaignTotal };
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
