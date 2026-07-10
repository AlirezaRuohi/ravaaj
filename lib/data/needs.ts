import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { getNeedRank } from "@/lib/data/ranking";
import { getNeedSignalCounts, getNeedSignalCountsForSlugs } from "@/lib/data/interactions";
import { NEED_SOLUTION_STATUS, needUrgencyLabel, normalizeContentCategory, normalizeNeedUrgency, type NeedSolutionStatus } from "@/lib/content-taxonomy";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type JsonRecord = Record<string, unknown>;
type ManagedProductRef = { title?: string; slug: string; subtitle?: string };
type ManagedNeedRef = { title?: string; slug: string };

export class NeedReferenceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NeedReferenceValidationError";
  }
}

export type NeedCurrentSolution = {
  title: string;
  description: string;
  badge?: string;
};

export type NeedTimelineStatus = "done" | "current" | "planned";
export type NeedTimelineStep = {
  title: string;
  date?: string;
  status: NeedTimelineStatus;
};

export type NeedSubmission = {
  title: string;
  slug?: string;
  category?: string;
  description: string;
  summary?: string;
  subtitle?: string;
  problemContext?: string; // legacy alias; converted to currentSolutions[]
  currentSolution?: string; // legacy alias; no longer stored in the single DB field
  currentSolutions?: unknown;
  targetAudience?: string;
  audience?: string;
  expectedPrice?: string | number;
  urgency?: string;
  tags?: string[];
  referenceUrl?: string;
  coverImageUrl?: string;
  allowPublic?: boolean;
  relatedProducts?: unknown;
  relatedProductSlugs?: unknown;
  similarNeeds?: unknown;
  similarNeedSlugs?: unknown;
  timelineSteps?: unknown;
  showTimeline?: boolean;
  builderUpdate?: unknown;
  builderUpdateText?: unknown;
  builderUpdateAt?: unknown;
  problem?: string;
  solution?: string;
  demoUrl?: string;
  // legacy fields are accepted for old clients but ignored as sources of progress status.
  solutionStatus?: string;
  stage?: string;
};

export type NeedDetailView = {
  slug: string;
  category: string;
  tag: NeedSolutionStatus;
  title: string;
  summary: string;
  description: string;
  cover?: string | null;
  author: string;
  authorAvatar?: string | null;
  rank: string;
  supportCount: number;
  testers: number;
  payers: number;
  followers: number;
  expectedPrice: number;
  weeklyGrowth: number;
  collectedAmount: number;
  paymentDistribution: { label: string; percent: number }[];
  paymentCount: number;
  relatedProducts: { title: string; slug: string; subtitle: string }[];
  similarNeeds: { title: string; slug: string; support: number }[];
  timelineSteps: NeedTimelineStep[];
  showTimeline: boolean;
  introducedAt: string;
  lastUpdate: string;
  builderUpdate?: { text: string; date?: string } | null;
  currentSolutions?: NeedCurrentSolution[];
  audience?: string | null;
  problem?: string | null;
  solution?: string | null;
  demoUrl?: string | null;
  urgency?: string | null;
  tags?: string[];
  referenceUrl?: string | null;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...(value as JsonRecord) } : {};
}

function parseJsonValue(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!text || !["[", "{"].includes(text[0] ?? "")) return value;
  try { return JSON.parse(text); } catch { return value; }
}

function objectArray(value: unknown): JsonRecord[] {
  const parsed = parseJsonValue(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((x): x is JsonRecord => typeof x === "object" && x !== null && !Array.isArray(x)).map((x) => ({ ...x }));
}

function stringArray(value: unknown): string[] {
  const parsed = parseJsonValue(value);
  if (Array.isArray(parsed)) return [...new Set(parsed.map(str).filter(Boolean))];
  return [...new Set(str(value).split(/[،,\n]/g).map((x) => x.trim()).filter(Boolean))];
}

function faNeedDate(d: Date): string {
  try { return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }); }
  catch { return d.toISOString().slice(0, 10); }
}

function splitManagedLine(line: string) {
  return line.split("|").map((part) => part.trim());
}

export const DEFAULT_NEED_TIMELINE_STEPS: NeedTimelineStep[] = [
  { title: "ثبت نیاز", date: "شروع مسیر", status: "done" },
  { title: "اعتبارسنجی با کاربران", date: "در انتظار مشارکت", status: "current" },
  { title: "جمع‌آوری حمایت و تستر", date: "پس از اعتبارسنجی", status: "planned" },
  { title: "دعوت سازنده یا همراهی", date: "پس از رسیدن به شواهد کافی", status: "planned" },
  { title: "ساخت نسخه اولیه محصول", date: "پس از شروع همراهی", status: "planned" },
];

function defaultNeedTimelineSteps(): NeedTimelineStep[] {
  return DEFAULT_NEED_TIMELINE_STEPS.map((step) => ({ ...step }));
}

function normalizeTimelineStatus(value: unknown, legacyDone?: unknown): NeedTimelineStatus {
  const raw = str(value).toLowerCase();
  if (["done", "completed", "complete", "انجام‌شده", "انجام شده", "تکمیل‌شده", "تکمیل شده"].includes(raw)) return "done";
  if (["current", "active", "در حال انجام", "مرحله فعلی", "فعلی"].includes(raw)) return "current";
  if (["planned", "pending", "todo", "برنامه‌ریزی‌شده", "برنامه ریزی شده", "در انتظار"].includes(raw)) return "planned";
  if (typeof legacyDone === "boolean") return legacyDone ? "done" : "planned";
  return "planned";
}

function parseManagedProducts(value: unknown): ManagedProductRef[] {
  const rows = objectArray(value)
    .map((item): ManagedProductRef => ({ title: str(item.title) || undefined, slug: str(item.slug), subtitle: str(item.subtitle ?? item.tagline ?? item.description) || undefined }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title, subtitle] = splitManagedLine(line);
    return { slug: slug || line, title: title || undefined, subtitle: subtitle || undefined };
  });
}

function parseManagedNeeds(value: unknown): ManagedNeedRef[] {
  const rows = objectArray(value)
    .map((item): ManagedNeedRef => ({ title: str(item.title) || undefined, slug: str(item.slug) }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title] = splitManagedLine(line);
    return { slug: slug || line, title: title || undefined };
  });
}

function parseCurrentSolutions(value: unknown): NeedCurrentSolution[] {
  const rows = objectArray(value)
    .map((item) => ({ title: str(item.title), description: str(item.description ?? item.text ?? item.problem), badge: str(item.badge) || undefined }))
    .filter((item) => item.title || item.description)
    .map((item) => ({ title: item.title || "راه‌حل فعلی", description: item.description || item.title, badge: item.badge }));
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [title, description, badge] = splitManagedLine(line);
    return { title: title || "راه‌حل فعلی", description: description || title || line, badge: badge || undefined };
  });
}

function parseTimelineSteps(value: unknown): NeedTimelineStep[] {
  const rows = objectArray(value)
    .map((item) => ({
      title: str(item.title ?? item.name ?? item.label),
      date: str(item.date ?? item.time ?? item.dueAt) || undefined,
      status: normalizeTimelineStatus(item.status, item.done ?? item.completed ?? item.isDone),
    }))
    .filter((item) => item.title);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [title, date, status] = splitManagedLine(line);
    return { title: title || line, date: date || undefined, status: normalizeTimelineStatus(status) };
  }).filter((item) => item.title);
}

function builderUpdateFrom(meta: JsonRecord): { text: string; date?: string } | null {
  const direct = asRecord(meta.builderUpdate ?? meta.creatorUpdate ?? meta.latestBuilderUpdate);
  const text = str(direct.text ?? direct.description ?? meta.builderUpdateText ?? meta.creatorUpdateText);
  if (!text) return null;
  return { text, date: str(direct.date ?? meta.builderUpdateAt ?? meta.creatorUpdateAt) || undefined };
}

function metadataIsPublic(meta: JsonRecord): boolean {
  return meta.allowPublic !== false;
}

function explicitRelatedProductSlugs(meta: JsonRecord): string[] {
  return [...new Set([
    ...parseManagedProducts(meta.relatedProducts).map((item) => item.slug),
    ...stringArray(meta.relatedProductSlugs ?? meta.relatedProductSlug),
  ].filter(Boolean))];
}

async function linkedProducts(needSlug: string, meta: JsonRecord) {
  const explicit = explicitRelatedProductSlugs(meta);
  return prisma.product.findMany({
    where: {
      status: { in: PUBLIC_REVIEW_STATUSES },
      OR: [
        ...(explicit.length ? [{ slug: { in: explicit } }] : []),
        { metadata: { path: ["needSlug"], equals: needSlug } },
      ],
    },
    orderBy: { updatedAt: "desc" },
    select: { title: true, slug: true, tagline: true, category: true },
  });
}

async function linkedCampaignCount(needId: string, needSlug: string): Promise<number> {
  return prisma.campaign.count({
    where: {
      status: { in: PUBLIC_REVIEW_STATUSES },
      OR: [
        { needId },
        { metadata: { path: ["needSlug"], equals: needSlug } },
      ],
    },
  });
}

export async function deriveNeedSolutionStatus(needId: string, needSlug: string, metadata: unknown): Promise<NeedSolutionStatus> {
  const meta = asRecord(metadata);
  const [products, campaigns] = await Promise.all([linkedProducts(needSlug, meta), linkedCampaignCount(needId, needSlug)]);
  if (products.length > 0) return NEED_SOLUTION_STATUS.product;
  if (campaigns > 0) return NEED_SOLUTION_STATUS.building;
  return NEED_SOLUTION_STATUS.none;
}

async function resolveRelatedProducts(meta: JsonRecord, needSlug: string) {
  const managed = parseManagedProducts(meta.relatedProducts);
  const managedBySlug = new Map(managed.map((item) => [item.slug, item]));
  const products = await linkedProducts(needSlug, meta);
  return products.slice(0, 6).map((product) => ({
    title: product.title,
    slug: product.slug,
    subtitle: managedBySlug.get(product.slug)?.subtitle ?? product.tagline ?? product.category ?? "محصول مرتبط",
  }));
}

async function resolveSimilarNeeds(meta: JsonRecord, category: string | null, excludeSlug: string) {
  const managed = parseManagedNeeds(meta.similarNeeds);
  const uniqueSlugs = [...new Set([
    ...managed.map((item) => item.slug),
    ...stringArray(meta.similarNeedSlugs ?? meta.similarNeedSlug),
  ].filter((slug) => slug && slug !== excludeSlug))];

  if (uniqueSlugs.length) {
    const rows = await prisma.need.findMany({
      where: { slug: { in: uniqueSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } },
      select: { title: true, slug: true, metadata: true },
    });
    const publicRows = rows.filter((row) => metadataIsPublic(asRecord(row.metadata))).slice(0, 6);
    const signals = await getNeedSignalCountsForSlugs(publicRows.map((row) => row.slug));
    return publicRows.map((row) => ({ title: row.title, slug: row.slug, support: signals.get(row.slug)?.support ?? 0 }));
  }

  const rows = await prisma.need.findMany({
    where: { slug: { not: excludeSlug }, status: { in: PUBLIC_REVIEW_STATUSES }, ...(category ? { category } : {}) },
    orderBy: { wantsCount: "desc" },
    take: 8,
    select: { title: true, slug: true, metadata: true },
  });
  const publicRows = rows.filter((row) => metadataIsPublic(asRecord(row.metadata))).slice(0, 3);
  const signals = await getNeedSignalCountsForSlugs(publicRows.map((row) => row.slug));
  return publicRows.map((row) => ({ title: row.title, slug: row.slug, support: signals.get(row.slug)?.support ?? 0 }));
}

async function needPaymentDistribution(slug: string): Promise<{ rows: { label: string; percent: number }[]; count: number }> {
  const payments = await prisma.payment.findMany({
    where: { status: PaymentStatus.success, AND: [{ metadata: { path: ["entitySlug"], equals: slug } }, { metadata: { path: ["entityKind"], equals: "need" } }] },
    select: { amount: true },
  });
  const count = payments.length;
  const buckets = [
    { label: "بیش از ۳۰۰٬۰۰۰ تومان", test: (a: number) => a > 300_000, n: 0 },
    { label: "۱۰۰٬۰۰۰ تا ۳۰۰٬۰۰۰ تومان", test: (a: number) => a >= 100_000 && a <= 300_000, n: 0 },
    { label: "کمتر از ۱۰۰٬۰۰۰ تومان", test: (a: number) => a < 100_000, n: 0 },
  ];
  for (const payment of payments) for (const bucket of buckets) if (bucket.test(payment.amount)) { bucket.n += 1; break; }
  return { rows: buckets.map((bucket) => ({ label: bucket.label, percent: count ? Math.round((bucket.n / count) * 100) : 0 })), count };
}

async function validateReferenceSlugs(input: Pick<NeedSubmission, "relatedProducts" | "relatedProductSlugs" | "similarNeeds" | "similarNeedSlugs">, selfSlug?: string) {
  const productSlugs = [...new Set([
    ...parseManagedProducts(input.relatedProducts).map((item) => item.slug),
    ...stringArray(input.relatedProductSlugs),
  ].filter(Boolean))].slice(0, 8);
  const rawNeedSlugs = [...new Set([
    ...parseManagedNeeds(input.similarNeeds).map((item) => item.slug),
    ...stringArray(input.similarNeedSlugs),
  ].filter(Boolean))];
  if (selfSlug && rawNeedSlugs.includes(selfSlug)) throw new NeedReferenceValidationError("یک نیاز نمی‌تواند به خودش به‌عنوان نیاز مشابه متصل شود.");
  const needSlugs = rawNeedSlugs.slice(0, 8);

  const [products, needs] = await Promise.all([
    productSlugs.length ? prisma.product.findMany({ where: { slug: { in: productSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true } }) : [],
    needSlugs.length ? prisma.need.findMany({ where: { slug: { in: needSlugs }, status: { in: PUBLIC_REVIEW_STATUSES } }, select: { slug: true, metadata: true } }) : [],
  ]);

  const validProducts = new Set(products.map((item) => item.slug));
  const validNeeds = new Set(needs.filter((item) => metadataIsPublic(asRecord(item.metadata))).map((item) => item.slug));
  const badProducts = productSlugs.filter((slug) => !validProducts.has(slug));
  const badNeeds = needSlugs.filter((slug) => !validNeeds.has(slug));
  if (badProducts.length) throw new NeedReferenceValidationError(`محصول منتشرشده‌ای با این slug پیدا نشد: ${badProducts.join("، ")}`);
  if (badNeeds.length) throw new NeedReferenceValidationError(`نیاز منتشرشده‌ای با این slug پیدا نشد: ${badNeeds.join("، ")}`);

  return { productSlugs, needSlugs };
}

export async function dbGetNeedDetailBySlug(rawSlug: string): Promise<NeedDetailView | null> {
  const slug = decodeSlug(rawSlug);
  const n = await prisma.need.findUnique({
    where: { slug },
    include: { author: { select: { name: true, username: true, phone: true, avatar: true } } },
  });
  if (!n || !PUBLIC_REVIEW_STATUSES.includes(n.status)) return null;
  const meta = asRecord(n.metadata);
  if (!metadataIsPublic(meta)) return null;

  const introducedAt = faNeedDate(n.createdAt);
  const [dist, relatedProducts, similarNeeds, rank, solutionStatus, signalCounts] = await Promise.all([
    needPaymentDistribution(slug),
    resolveRelatedProducts(meta, slug),
    resolveSimilarNeeds(meta, n.category, slug),
    getNeedRank(slug),
    deriveNeedSolutionStatus(n.id, n.slug, meta),
    getNeedSignalCounts(slug),
  ]);

  const currentSolutions = parseCurrentSolutions(meta.currentSolutions);
  if (!currentSolutions.length && n.currentSolution) currentSolutions.push({ title: "راه‌حل فعلی", description: n.currentSolution });
  const hasStoredTimeline = Object.prototype.hasOwnProperty.call(meta, "timelineSteps") || Object.prototype.hasOwnProperty.call(meta, "customTimeline");
  const timelineSteps = hasStoredTimeline ? parseTimelineSteps(meta.timelineSteps ?? meta.customTimeline) : defaultNeedTimelineSteps();
  const summary = str(meta.summary ?? meta.subtitle) || n.problem || n.description.slice(0, 180);

  return {
    paymentDistribution: dist.rows,
    paymentCount: dist.count,
    relatedProducts,
    similarNeeds,
    timelineSteps,
    showTimeline: meta.showTimeline !== false,
    slug: n.slug,
    category: normalizeContentCategory(n.category),
    tag: solutionStatus,
    title: n.title,
    summary,
    description: n.description,
    cover: str(meta.coverImage ?? meta.cover ?? meta.image) || null,
    author: n.author?.name?.trim() || n.author?.username?.trim() || n.author?.phone?.trim() || "کاربر رواج",
    authorAvatar: n.author?.avatar ?? null,
    rank: rank ? `#${rank.rank.toLocaleString("fa-IR")}` : "—",
    supportCount: signalCounts.support,
    testers: signalCounts.tester,
    payers: signalCounts.willingToPay,
    followers: signalCounts.follow,
    expectedPrice: Number(meta.expectedPrice) || 0,
    weeklyGrowth: 0,
    collectedAmount: n.collectedAmount,
    introducedAt,
    lastUpdate: faNeedDate(n.updatedAt),
    builderUpdate: builderUpdateFrom(meta),
    currentSolutions,
    audience: n.audience,
    problem: n.problem,
    solution: n.solution,
    demoUrl: n.demoUrl,
    urgency: needUrgencyLabel(meta.urgency),
    tags: stringArray(meta.tags),
    referenceUrl: str(meta.referenceUrl) || null,
  };
}

function slugify(value: string): string { return makeSlug(value, "need"); }

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 1;
  while (await prisma.need.findUnique({ where: { slug } })) slug = `${base}-${i++}`;
  return slug;
}

function normalizedCurrentSolutions(input: NeedSubmission): NeedCurrentSolution[] {
  const parsed = parseCurrentSolutions(input.currentSolutions);
  if (parsed.length) return parsed.slice(0, 8);
  const legacy = str(input.problemContext ?? input.currentSolution);
  return legacy ? [{ title: "راه‌حل فعلی", description: legacy }] : [];
}

function buildNeedMetadata(input: NeedSubmission, refs: { productSlugs: string[]; needSlugs: string[] }) {
  const summary = str(input.summary ?? input.subtitle) || null;
  const parsedTimeline = parseTimelineSteps(input.timelineSteps);
  const timelineSteps = input.timelineSteps === undefined ? defaultNeedTimelineSteps() : parsedTimeline.slice(0, 10);
  const builderUpdateText = str(input.builderUpdateText ?? asRecord(input.builderUpdate).text);
  return {
    summary,
    subtitle: summary,
    expectedPrice: Number(input.expectedPrice) > 0 ? Number(input.expectedPrice) : null,
    urgency: normalizeNeedUrgency(input.urgency),
    tags: stringArray(input.tags).slice(0, 12),
    referenceUrl: str(input.referenceUrl) || null,
    cover: str(input.coverImageUrl) || null,
    coverImage: str(input.coverImageUrl) || null,
    image: str(input.coverImageUrl) || null,
    allowPublic: input.allowPublic ?? true,
    relatedProducts: refs.productSlugs.map((slug) => ({ slug })),
    relatedProductSlugs: refs.productSlugs,
    similarNeeds: refs.needSlugs.map((slug) => ({ slug })),
    similarNeedSlugs: refs.needSlugs,
    currentSolutions: normalizedCurrentSolutions(input),
    timelineSteps,
    showTimeline: input.showTimeline ?? true,
    builderUpdateText: builderUpdateText || null,
    builderUpdateAt: builderUpdateText ? new Date().toISOString() : null,
  } as Prisma.InputJsonValue;
}

export async function dbCreateNeed(input: NeedSubmission, authorUserId?: string) {
  const title = str(input.title);
  const description = str(input.description);
  if (!title || !str(input.problem) || !description) throw new Error("عنوان، صورت مسئله و شرح کامل نیاز الزامی است.");
  const refs = await validateReferenceSlugs(input);
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : title));
  return prisma.need.create({
    data: {
      slug,
      title,
      description,
      category: normalizeContentCategory(input.category),
      audience: str(input.targetAudience ?? input.audience) || null,
      currentSolution: null,
      status: ReviewStatus.pending_review,
      stage: null,
      problem: str(input.problem) || null,
      solution: str(input.solution) || null,
      demoUrl: str(input.demoUrl) || null,
      authorUserId: authorUserId ?? null,
      metadata: buildNeedMetadata(input, refs),
    },
  });
}

export async function dbListNeeds() {
  const rows = await prisma.need.findMany({ where: { status: { in: PUBLIC_REVIEW_STATUSES } }, orderBy: { createdAt: "desc" } });
  const publicRows = rows.filter((row) => metadataIsPublic(asRecord(row.metadata)));
  const signals = await getNeedSignalCountsForSlugs(publicRows.map((row) => row.slug));
  return publicRows.map((row) => {
    const counts = signals.get(row.slug);
    return counts ? { ...row, wantsCount: counts.support, followerCount: counts.follow, testersCount: counts.tester, willingToPayCount: counts.willingToPay } : row;
  });
}

export async function dbUpdateNeed(slug: string, userId: string, fields: Partial<NeedSubmission> & { coverUrl?: string }) {
  const n = await prisma.need.findUnique({ where: { slug }, select: { authorUserId: true, metadata: true } });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (n.authorUserId !== userId) return { ok: false as const, status: 403, error: "Not your need" };

  const meta = asRecord(n.metadata);
  const data: Prisma.NeedUpdateInput = {};
  let metaChanged = false;
  const markMeta = () => { metaChanged = true; };

  if (typeof fields.title === "string" && fields.title.trim()) data.title = fields.title.trim();
  if (typeof fields.description === "string") data.description = fields.description.trim();
  if (typeof fields.category === "string") data.category = normalizeContentCategory(fields.category);
  if (typeof fields.targetAudience === "string" || typeof fields.audience === "string") data.audience = str(fields.targetAudience ?? fields.audience) || null;
  if (typeof fields.problem === "string") data.problem = fields.problem.trim() || null;
  if (typeof fields.solution === "string") data.solution = fields.solution.trim() || null;
  if (typeof fields.demoUrl === "string") data.demoUrl = fields.demoUrl.trim() || null;

  if (typeof fields.summary === "string" || typeof fields.subtitle === "string") {
    const summary = str(fields.summary ?? fields.subtitle);
    meta.summary = summary || null; meta.subtitle = summary || null; markMeta();
  }
  if (typeof fields.expectedPrice === "string" || typeof fields.expectedPrice === "number") {
    const price = Number(fields.expectedPrice); meta.expectedPrice = Number.isFinite(price) && price > 0 ? price : null; markMeta();
  }
  if (typeof fields.urgency === "string") { meta.urgency = normalizeNeedUrgency(fields.urgency); markMeta(); }
  if (typeof fields.referenceUrl === "string") { meta.referenceUrl = fields.referenceUrl.trim() || null; markMeta(); }
  if (fields.tags !== undefined) { meta.tags = stringArray(fields.tags).slice(0, 12); markMeta(); }
  if (typeof fields.allowPublic === "boolean") { meta.allowPublic = fields.allowPublic; markMeta(); }
  if (typeof fields.showTimeline === "boolean") { meta.showTimeline = fields.showTimeline; markMeta(); }
  if (fields.currentSolutions !== undefined || fields.currentSolution !== undefined || fields.problemContext !== undefined) {
    meta.currentSolutions = normalizedCurrentSolutions(fields as NeedSubmission).slice(0, 8) as unknown as Prisma.InputJsonValue; markMeta();
  }

  if (fields.relatedProducts !== undefined || fields.relatedProductSlugs !== undefined) {
    const refs = await validateReferenceSlugs({ relatedProducts: fields.relatedProducts, relatedProductSlugs: fields.relatedProductSlugs });
    meta.relatedProducts = refs.productSlugs.map((item) => ({ slug: item })) as unknown as Prisma.InputJsonValue;
    meta.relatedProductSlugs = refs.productSlugs; markMeta();
  }
  if (fields.similarNeeds !== undefined || fields.similarNeedSlugs !== undefined) {
    const refs = await validateReferenceSlugs({ similarNeeds: fields.similarNeeds, similarNeedSlugs: fields.similarNeedSlugs }, slug);
    meta.similarNeeds = refs.needSlugs.map((item) => ({ slug: item })) as unknown as Prisma.InputJsonValue;
    meta.similarNeedSlugs = refs.needSlugs; markMeta();
  }
  if (fields.timelineSteps !== undefined) { meta.timelineSteps = parseTimelineSteps(fields.timelineSteps).slice(0, 10) as unknown as Prisma.InputJsonValue; markMeta(); }

  if (fields.builderUpdateText !== undefined || fields.builderUpdate !== undefined) {
    const updateRecord = asRecord(fields.builderUpdate);
    const nextText = str(fields.builderUpdateText ?? updateRecord.text ?? updateRecord.description);
    const previousText = str(meta.builderUpdateText ?? asRecord(meta.builderUpdate).text);
    if (nextText !== previousText) {
      meta.builderUpdateText = nextText || null;
      meta.builderUpdateAt = nextText ? new Date().toISOString() : null;
      markMeta();
    }
  }

  if (typeof fields.coverUrl === "string" || typeof fields.coverImageUrl === "string") {
    const cover = str(fields.coverUrl ?? fields.coverImageUrl);
    meta.cover = cover || null; meta.coverImage = cover || null; meta.image = cover || null; markMeta();
  }

  if (metaChanged) data.metadata = meta as Prisma.InputJsonValue;
  await prisma.need.update({ where: { slug }, data });
  return { ok: true as const };
}

export async function dbDeleteNeed(slug: string, userId: string) {
  const n = await prisma.need.findUnique({ where: { slug }, select: { authorUserId: true } });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (n.authorUserId !== userId) return { ok: false as const, status: 403, error: "Not your need" };
  await prisma.need.delete({ where: { slug } });
  return { ok: true as const };
}
