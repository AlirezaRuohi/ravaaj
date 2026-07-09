import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";
import { getNeedRank } from "@/lib/data/ranking";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type JsonRecord = Record<string, unknown>;

type ManagedProductRef = { title?: string; slug: string; subtitle?: string };
type ManagedNeedRef = { title?: string; slug: string; support?: number };

export type NeedCurrentSolution = {
  title: string;
  description: string;
  badge?: string;
};

export type NeedTimelineStep = {
  title: string;
  date?: string;
  done?: boolean;
};

export type NeedSubmission = {
  title: string;
  slug?: string;
  category?: string;
  solutionStatus?: string; // وضعیت فعلی راه‌حل (تگ صفحه جزئیات)
  description: string;
  summary?: string; // متن کوتاه زیر عنوان کارت نیاز
  subtitle?: string; // alias برای سازگاری با فرم‌ها/پنل ادمین
  problemContext?: string;
  currentSolution?: string;
  currentSolutions?: unknown;
  targetAudience?: string;
  audience?: string;
  expectedPrice?: string | number; // قیمت موردانتظار (medianPrice صفحه جزئیات)
  urgency?: string;
  tags?: string[];
  referenceUrl?: string;
  coverImageUrl?: string;
  coverImageName?: string;
  allowPublic?: boolean;
  relatedProducts?: unknown;
  relatedProductSlugs?: unknown;
  similarNeeds?: unknown;
  similarNeedSlugs?: unknown;
  timelineSteps?: unknown;
  builderUpdate?: unknown;
  builderUpdateText?: unknown;
  builderUpdateAt?: unknown;
  // optional "idea" fields (ideas are needs)
  stage?: string;
  problem?: string;
  solution?: string;
  demoUrl?: string;
};

export type NeedDetailView = {
  slug: string;
  category: string;
  tag: string;
  title: string;
  description: string;
  author: string;
  authorAvatar?: string | null;
  rank: string;
  supportCount: number;
  testers: number;
  payers: number;
  followers: number;
  medianPrice: number;
  weeklyGrowth: number;
  collectedAmount: number;
  paymentDistribution: { label: string; percent: number }[];
  paymentCount: number;
  relatedProducts: { title: string; slug: string; subtitle: string }[];
  similarNeeds: { title: string; slug: string; support: number }[];
  timelineSteps: NeedTimelineStep[];
  introducedAt: string;
  lastUpdate: string;
  builderUpdate?: { text: string; date?: string } | null;
  currentSolution?: string | null;
  currentSolutions?: NeedCurrentSolution[];
  audience?: string | null;
  stage?: string | null;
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
  try {
    return JSON.parse(text);
  } catch {
    return value;
  }
}

function objectArray(value: unknown): JsonRecord[] {
  const parsed = parseJsonValue(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((x): x is JsonRecord => typeof x === "object" && x !== null && !Array.isArray(x)).map((x) => ({ ...x }));
}

function stringArray(value: unknown): string[] {
  const parsed = parseJsonValue(value);
  if (Array.isArray(parsed)) return parsed.map(str).filter(Boolean);
  return str(value)
    .split(/[،,\n]/g)
    .map((x) => x.trim())
    .filter(Boolean);
}

function faNeedDate(d: Date): string {
  try {
    return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function splitManagedLine(line: string) {
  return line.split("|").map((part) => part.trim());
}

export const DEFAULT_NEED_TIMELINE_STEPS: NeedTimelineStep[] = [
  { title: "ثبت نیاز", date: "شروع مسیر", done: true },
  { title: "اعتبارسنجی با کاربران", date: "در انتظار مشارکت", done: false },
  { title: "جمع‌آوری حمایت و تستر", date: "در حال پیگیری", done: false },
  { title: "دعوت سازنده یا همراهی", date: "پس از رسیدن به شواهد کافی", done: false },
  { title: "ساخت نسخه اولیه محصول", date: "پس از شروع همراهی", done: false },
];

function defaultNeedTimelineSteps(): NeedTimelineStep[] {
  return DEFAULT_NEED_TIMELINE_STEPS.map((step) => ({ ...step }));
}

function truthyDone(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  const clean = str(value).trim().toLowerCase();
  if (["true", "1", "done", "yes", "completed", "complete", "انجام شده", "انجام‌شده", "انجام شد", "تکمیل شده", "تکمیل‌شده"].includes(clean)) return true;
  if (["false", "0", "todo", "no", "pending", "planned", "در انتظار", "انجام نشده", "انجام‌نشده"].includes(clean)) return false;
  return undefined;
}

function timelineDateFrom(value: unknown): string | undefined {
  const text = str(value);
  if (!text) return undefined;
  return truthyDone(text) === undefined ? text : undefined;
}

function parseManagedProducts(value: unknown): ManagedProductRef[] {
  const rows: ManagedProductRef[] = objectArray(value)
    .map((item): ManagedProductRef => ({ title: str(item.title) || undefined, slug: str(item.slug), subtitle: str(item.subtitle ?? item.tagline ?? item.description) || undefined }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title, subtitle] = splitManagedLine(line);
    return { slug: slug || line, title, subtitle };
  });
}

function parseManagedNeeds(value: unknown): ManagedNeedRef[] {
  const rows: ManagedNeedRef[] = objectArray(value)
    .map((item): ManagedNeedRef => ({ title: str(item.title) || undefined, slug: str(item.slug), support: Number(item.support ?? item.wantsCount ?? 0) || 0 }))
    .filter((item) => item.slug);
  if (rows.length) return rows;
  return stringArray(value).map((line) => {
    const [slug, title, support] = splitManagedLine(line);
    return { slug: slug || line, title, support: Number(support ?? 0) || 0 };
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
    return { title: title || line, description: description || title || line, badge };
  });
}

function parseTimelineSteps(value: unknown): NeedTimelineStep[] {
  const rows = objectArray(value)
    .map((item) => ({
      title: str(item.title ?? item.name ?? item.label),
      date: timelineDateFrom(item.date ?? item.time ?? item.dueAt ?? item.status),
      done: truthyDone(item.done ?? item.completed ?? item.isDone ?? item.status) ?? false,
    }))
    .filter((item) => item.title);
  if (rows.length) return rows;
  return stringArray(value)
    .map((line) => {
      const [title, date, done] = splitManagedLine(line);
      return { title: title || line, date: timelineDateFrom(date), done: truthyDone(done) ?? false };
    })
    .filter((item) => item.title);
}

function builderUpdateFrom(meta: JsonRecord): { text: string; date?: string } | null {
  const direct = asRecord(meta.builderUpdate ?? meta.creatorUpdate ?? meta.latestBuilderUpdate);
  const text = str(direct.text ?? direct.description ?? meta.builderUpdateText ?? meta.creatorUpdateText);
  if (!text) return null;
  return { text, date: str(direct.date ?? meta.builderUpdateAt ?? meta.creatorUpdateAt) || undefined };
}

function defaultTimeline(introducedAt: string, discussionCount: number, collectedAmount: number): NeedTimelineStep[] {
  return [
    { title: "ثبت نیاز", date: introducedAt, done: true },
    { title: "بررسی جامعه", date: discussionCount ? `${discussionCount.toLocaleString("fa-IR")} گفت‌وگو` : "در انتظار گفت‌وگو", done: discussionCount > 0 },
    { title: "سنجش پرداخت واقعی", date: collectedAmount > 0 ? `${collectedAmount.toLocaleString("fa-IR")} تومان` : "هنوز ثبت نشده", done: collectedAmount > 0 },
    { title: "اعلام علاقه سازنده", date: "پس از ثبت سازنده", done: false },
    { title: "شروع ساخت MVP", date: "پس از تأیید مسیر", done: false },
  ];
}

async function resolveRelatedProducts(meta: JsonRecord, category: string | null) {
  const managed: ManagedProductRef[] = [
    ...parseManagedProducts(meta.relatedProducts),
    ...stringArray(meta.relatedProductSlugs ?? meta.relatedProductSlug).map((slug): ManagedProductRef => ({ slug })),
  ];
  const uniqueSlugs = [...new Set(managed.map((item) => item.slug).filter(Boolean))];
  if (uniqueSlugs.length) {
    const products = await prisma.product.findMany({
      where: { slug: { in: uniqueSlugs } },
      select: { title: true, slug: true, tagline: true, category: true },
    });
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    return uniqueSlugs
      .map((slug) => {
        const db = bySlug.get(slug);
        const m = managed.find((item) => item.slug === slug);
        if (!db && !m?.title) return null;
        return {
          title: db?.title ?? m?.title ?? slug,
          slug,
          subtitle: m?.subtitle ?? db?.tagline ?? db?.category ?? "محصول مرتبط",
        };
      })
      .filter((x): x is { title: string; slug: string; subtitle: string } => x !== null)
      .slice(0, 6);
  }

  return prisma.product
    .findMany({ where: category ? { category } : {}, orderBy: { viewCount: "desc" }, take: 3, select: { title: true, slug: true, tagline: true, category: true } })
    .then((products) => products.map((p) => ({ title: p.title, slug: p.slug, subtitle: p.tagline || p.category || "محصول رواج" })));
}

async function resolveSimilarNeeds(meta: JsonRecord, category: string | null, excludeSlug: string) {
  const managed: ManagedNeedRef[] = [
    ...parseManagedNeeds(meta.similarNeeds),
    ...stringArray(meta.similarNeedSlugs ?? meta.similarNeedSlug).map((slug): ManagedNeedRef => ({ slug })),
  ];
  const uniqueSlugs = [...new Set(managed.map((item) => item.slug).filter((slug) => slug && slug !== excludeSlug))];
  if (uniqueSlugs.length) {
    const needs = await prisma.need.findMany({
      where: { slug: { in: uniqueSlugs } },
      select: { title: true, slug: true, wantsCount: true },
    });
    const bySlug = new Map(needs.map((n) => [n.slug, n]));
    return uniqueSlugs
      .map((slug) => {
        const db = bySlug.get(slug);
        const m = managed.find((item) => item.slug === slug);
        if (!db && !m?.title) return null;
        return { title: db?.title ?? m?.title ?? slug, slug, support: db?.wantsCount ?? m?.support ?? 0 };
      })
      .filter((x): x is { title: string; slug: string; support: number } => x !== null)
      .slice(0, 6);
  }

  return prisma.need
    .findMany({
      where: { slug: { not: excludeSlug }, ...(category ? { category } : {}) },
      orderBy: { wantsCount: "desc" },
      take: 3,
      select: { title: true, slug: true, wantsCount: true },
    })
    .then((needs) => needs.map((n) => ({ title: n.title, slug: n.slug, support: n.wantsCount })));
}

// پراکندگی مبلغِ پرداخت‌های واقعیِ یک نیاز (۳ بازه)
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
  for (const p of payments) for (const b of buckets) if (b.test(p.amount)) { b.n++; break; }
  const rows = buckets.map((b) => ({ label: b.label, percent: count ? Math.round((b.n / count) * 100) : 0 }));
  return { rows, count };
}

// جزئیات کاملِ یک نیازِ واقعی از DB (برای صفحهٔ جزئیات نیاز)
export async function dbGetNeedDetailBySlug(rawSlug: string): Promise<NeedDetailView | null> {
  const slug = decodeSlug(rawSlug);
  const n = await prisma.need.findUnique({ where: { slug }, include: { author: { select: { name: true, username: true, phone: true, avatar: true } }, _count: { select: { discussions: true } } } });
  if (!n) return null;
  const meta = asRecord(n.metadata);
  const managedRelatedProducts = parseManagedProducts(meta.relatedProducts).length > 0 || stringArray(meta.relatedProductSlugs ?? meta.relatedProductSlug).length > 0;
  const rawSolutionStatus = str(meta.solutionStatus);
  const hasWorkInProgress = Boolean(n.currentSolution || n.solution || n.demoUrl || (n.stage && n.stage !== "idea"));
  const safeSolutionStatus = rawSolutionStatus === "محصول مرتبط دارد" && !managedRelatedProducts
    ? hasWorkInProgress ? "در حال ساخت" : "بدون راه‌حل"
    : rawSolutionStatus || (hasWorkInProgress ? "در حال ساخت" : "بدون راه‌حل");
  const price = Number(meta.expectedPrice) || 0;
  const introducedAt = faNeedDate(n.createdAt);
  const [dist, relatedProducts, similarNeeds, rank] = await Promise.all([
    needPaymentDistribution(slug),
    resolveRelatedProducts(meta, n.category),
    resolveSimilarNeeds(meta, n.category, slug),
    getNeedRank(slug),
  ]);
  const currentSolutions = parseCurrentSolutions(meta.currentSolutions);
  if (currentSolutions.length === 0 && n.currentSolution) {
    currentSolutions.push({ title: "راه‌حل فعلی", description: n.currentSolution });
  }
  if (currentSolutions.length === 0 && n.problem) {
    currentSolutions.push({ title: "صورت مسئله", description: n.problem, badge: "مسئله اصلی" });
  }
  const parsedTimelineSteps = parseTimelineSteps(meta.timelineSteps ?? meta.customTimeline);
  const timelineSteps = parsedTimelineSteps.length ? parsedTimelineSteps : defaultNeedTimelineSteps();
  const builderUpdate = builderUpdateFrom(meta);
  return {
    paymentDistribution: dist.rows,
    paymentCount: dist.count,
    relatedProducts,
    similarNeeds,
    timelineSteps,
    slug: n.slug,
    category: n.category ?? "نیاز",
    tag: safeSolutionStatus || n.category || "نیاز",
    title: n.title,
    description: n.description,
    author: n.author?.name?.trim() || n.author?.username?.trim() || n.author?.phone?.trim() || "کاربر رواج",
    authorAvatar: n.author?.avatar ?? null,
    rank: rank ? `#${rank.rank.toLocaleString("fa-IR")}` : "—",
    supportCount: n.wantsCount,
    testers: n.testersCount,
    payers: n.willingToPayCount,
    followers: n.followerCount,
    medianPrice: price,
    weeklyGrowth: 0,
    collectedAmount: n.collectedAmount,
    introducedAt,
    lastUpdate: faNeedDate(n.updatedAt),
    builderUpdate,
    currentSolution: n.currentSolution,
    currentSolutions,
    audience: n.audience,
    stage: n.stage,
    problem: n.problem,
    solution: n.solution,
    demoUrl: n.demoUrl,
    urgency: str(meta.urgency) || null,
    tags: stringArray(meta.tags),
    referenceUrl: str(meta.referenceUrl) || null,
  };
}

function slugify(value: string): string {
  return makeSlug(value, "need");
}

async function uniqueSlug(base: string): Promise<string> {
  let slug = base;
  let i = 1;
  while (await prisma.need.findUnique({ where: { slug } })) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

function buildNeedMetadata(input: NeedSubmission) {
  const summary = input.summary?.trim() || input.subtitle?.trim() || null;
  const relatedProducts = parseManagedProducts(input.relatedProducts).slice(0, 8);
  const relatedProductSlugs = stringArray(input.relatedProductSlugs).slice(0, 8);
  const similarNeeds = parseManagedNeeds(input.similarNeeds).slice(0, 8);
  const similarNeedSlugs = stringArray(input.similarNeedSlugs).slice(0, 8);
  const currentSolutions = parseCurrentSolutions(input.currentSolutions).slice(0, 8);
  const timelineSteps = (parseTimelineSteps(input.timelineSteps).length ? parseTimelineSteps(input.timelineSteps) : defaultNeedTimelineSteps()).slice(0, 8);
  const builderUpdateText = str(input.builderUpdateText);
  return {
    summary,
    subtitle: summary,
    solutionStatus: input.solutionStatus ?? null,
    expectedPrice: input.expectedPrice ? Number(input.expectedPrice) || null : null,
    urgency: input.urgency ?? null,
    tags: input.tags ?? [],
    referenceUrl: input.referenceUrl ?? null,
    cover: input.coverImageUrl || null,
    coverImage: input.coverImageUrl || null,
    image: input.coverImageUrl || null,
    coverImageName: input.coverImageName || null,
    allowPublic: input.allowPublic ?? true,
    relatedProducts,
    relatedProductSlugs,
    similarNeeds,
    similarNeedSlugs,
    currentSolutions,
    timelineSteps,
    builderUpdateText: builderUpdateText || null,
    builderUpdateAt: builderUpdateText ? str(input.builderUpdateAt) || new Date().toISOString() : null,
  } as Prisma.InputJsonValue;
}

export async function dbCreateNeed(input: NeedSubmission, authorUserId?: string) {
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : input.title));
  return prisma.need.create({
    data: {
      slug,
      title: input.title,
      description: input.description,
      category: input.category || null,
      audience: input.targetAudience || input.audience || null,
      currentSolution: input.problemContext || input.currentSolution || input.solution || null,
      status: ReviewStatus.pending_review,
      stage: input.stage || null,
      problem: input.problem || null,
      solution: input.solution || null,
      demoUrl: input.demoUrl || null,
      authorUserId: authorUserId ?? null,
      metadata: buildNeedMetadata(input),
    },
  });
}

export async function dbListNeeds() {
  return prisma.need.findMany({
    // «تأیید» ادمین وضعیت را approved و «انتشار» آن را published می‌کند؛ هر دو دیده می‌شوند.
    where: { status: { in: PUBLIC_REVIEW_STATUSES } },
    orderBy: { createdAt: "desc" },
  });
}

// ─── ویرایش/حذف نیازِ خود کاربر (از داشبورد) ───────────────────────
export async function dbUpdateNeed(
  slug: string,
  userId: string,
  fields: Partial<NeedSubmission> & { coverUrl?: string },
) {
  const n = await prisma.need.findUnique({ where: { slug }, select: { authorUserId: true, metadata: true } });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (n.authorUserId !== userId) return { ok: false as const, status: 403, error: "Not your need" };

  const meta = asRecord(n.metadata);
  const data: {
    title?: string;
    description?: string;
    category?: string | null;
    audience?: string | null;
    currentSolution?: string | null;
    stage?: string | null;
    problem?: string | null;
    solution?: string | null;
    demoUrl?: string | null;
    metadata?: Prisma.InputJsonValue;
  } = {};

  const markMeta = () => {
    data.metadata = meta as Prisma.InputJsonValue;
  };

  if (typeof fields.title === "string" && fields.title.trim()) data.title = fields.title.trim();
  if (typeof fields.description === "string") data.description = fields.description.trim();
  if (typeof fields.category === "string") data.category = fields.category.trim() || null;
  if (typeof fields.targetAudience === "string" || typeof fields.audience === "string") data.audience = str(fields.targetAudience ?? fields.audience) || null;
  if (typeof fields.currentSolution === "string") data.currentSolution = fields.currentSolution.trim() || null;
  if (typeof fields.stage === "string") data.stage = fields.stage.trim() || null;
  if (typeof fields.problem === "string") data.problem = fields.problem.trim() || null;
  if (typeof fields.solution === "string") data.solution = fields.solution.trim() || null;
  if (typeof fields.demoUrl === "string") data.demoUrl = fields.demoUrl.trim() || null;

  if (typeof fields.summary === "string" || typeof fields.subtitle === "string") {
    const summary = str(fields.summary ?? fields.subtitle);
    meta.summary = summary || null;
    meta.subtitle = summary || null;
    markMeta();
  }

  if (typeof fields.solutionStatus === "string") { meta.solutionStatus = fields.solutionStatus.trim() || null; markMeta(); }
  if (typeof fields.expectedPrice === "string" || typeof fields.expectedPrice === "number") {
    const price = Number(fields.expectedPrice);
    meta.expectedPrice = Number.isFinite(price) && price > 0 ? price : null;
    markMeta();
  }
  if (typeof fields.urgency === "string") { meta.urgency = fields.urgency.trim() || null; markMeta(); }
  if (typeof fields.referenceUrl === "string") { meta.referenceUrl = fields.referenceUrl.trim() || null; markMeta(); }
  if (fields.tags !== undefined) { meta.tags = stringArray(fields.tags).slice(0, 12); markMeta(); }

  if (fields.currentSolutions !== undefined) { meta.currentSolutions = parseCurrentSolutions(fields.currentSolutions).slice(0, 8) as unknown as Prisma.InputJsonValue; markMeta(); }
  if (fields.relatedProducts !== undefined || fields.relatedProductSlugs !== undefined) {
    meta.relatedProducts = parseManagedProducts(fields.relatedProducts).slice(0, 8) as unknown as Prisma.InputJsonValue;
    meta.relatedProductSlugs = stringArray(fields.relatedProductSlugs).slice(0, 8);
    markMeta();
  }
  if (fields.similarNeeds !== undefined || fields.similarNeedSlugs !== undefined) {
    meta.similarNeeds = parseManagedNeeds(fields.similarNeeds).slice(0, 8) as unknown as Prisma.InputJsonValue;
    meta.similarNeedSlugs = stringArray(fields.similarNeedSlugs).slice(0, 8);
    markMeta();
  }
  if (fields.timelineSteps !== undefined) { meta.timelineSteps = parseTimelineSteps(fields.timelineSteps).slice(0, 10) as unknown as Prisma.InputJsonValue; markMeta(); }

  if (fields.builderUpdateText !== undefined || fields.builderUpdate !== undefined) {
    const updateRecord = asRecord(fields.builderUpdate);
    const text = str(fields.builderUpdateText ?? updateRecord.text ?? updateRecord.description);
    meta.builderUpdateText = text || null;
    meta.builderUpdateAt = text ? str(fields.builderUpdateAt ?? updateRecord.date) || new Date().toISOString() : null;
    markMeta();
  }

  if (typeof fields.coverUrl === "string") {
    const cover = fields.coverUrl.trim();
    if (cover) {
      meta.cover = cover;
      meta.coverImage = cover;
      meta.image = cover;
    } else {
      delete meta.cover;
      delete meta.coverImage;
      delete meta.image;
      delete meta.coverImageName;
    }
    markMeta();
  }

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
