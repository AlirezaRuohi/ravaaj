import { PaymentStatus, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { slugify as makeSlug, decodeSlug } from "@/lib/slugify";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

export type NeedSubmission = {
  title: string;
  slug?: string;
  category?: string;
  solutionStatus?: string; // وضعیت فعلی راه‌حل (تگ صفحه جزئیات)
  description: string;
  summary?: string; // متن کوتاه زیر عنوان کارت نیاز
  subtitle?: string; // alias برای سازگاری با فرم‌ها/پنل ادمین
  problemContext?: string;
  targetAudience?: string;
  expectedPrice?: string | number; // قیمت موردانتظار (medianPrice صفحه جزئیات)
  urgency?: string;
  tags?: string[];
  referenceUrl?: string;
  coverImageUrl?: string;
  coverImageName?: string;
  allowPublic?: boolean;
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
  introducedAt: string;
  lastUpdate: string;
  currentSolution?: string | null;
  audience?: string | null;
  stage?: string | null;
  problem?: string | null;
  solution?: string | null;
  demoUrl?: string | null;
  urgency?: string | null;
  tags?: string[];
  referenceUrl?: string | null;
};

function faNeedDate(d: Date): string {
  try {
    return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

// محصولات و نیازهای واقعیِ هم‌دستهٔ این نیاز
async function needRelations(category: string | null, excludeSlug: string) {
  const prodSelect = { title: true, slug: true, tagline: true, category: true };
  let [products, needs] = await Promise.all([
    prisma.product.findMany({ where: category ? { category } : {}, orderBy: { viewCount: "desc" }, take: 3, select: prodSelect }),
    prisma.need.findMany({
      where: { slug: { not: excludeSlug }, ...(category ? { category } : {}) },
      orderBy: { wantsCount: "desc" },
      take: 3,
      select: { title: true, slug: true, wantsCount: true },
    }),
  ]);
  // اگر در همان دسته محصولی نبود، محبوب‌ترین محصولات واقعی را نشان بده
  if (products.length === 0) {
    products = await prisma.product.findMany({ orderBy: { viewCount: "desc" }, take: 3, select: prodSelect });
  }
  if (needs.length === 0) {
    needs = await prisma.need.findMany({ where: { slug: { not: excludeSlug } }, orderBy: { wantsCount: "desc" }, take: 3, select: { title: true, slug: true, wantsCount: true } });
  }
  return {
    relatedProducts: products.map((p) => ({ title: p.title, slug: p.slug, subtitle: p.tagline || p.category || "محصول رواج" })),
    similarNeeds: needs.map((n) => ({ title: n.title, slug: n.slug, support: n.wantsCount })),
  };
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
  const n = await prisma.need.findUnique({ where: { slug }, include: { author: { select: { name: true } } } });
  if (!n) return null;
  const meta = (n.metadata ?? {}) as Record<string, unknown>;
  const relatedProductsMeta = Array.isArray(meta.relatedProducts) ? meta.relatedProducts : [];
  const hasRelatedProduct =
    (typeof meta.relatedProductSlug === "string" && meta.relatedProductSlug.trim().length > 0) ||
    relatedProductsMeta.some((item) => Boolean(item));
  const rawSolutionStatus = typeof meta.solutionStatus === "string" ? meta.solutionStatus.trim() : "";
  const hasWorkInProgress = Boolean(n.currentSolution || n.solution || n.demoUrl || (n.stage && n.stage !== "idea"));
  const safeSolutionStatus = rawSolutionStatus === "محصول مرتبط دارد" && !hasRelatedProduct
    ? hasWorkInProgress ? "در حال ساخت" : "بدون راه‌حل"
    : rawSolutionStatus;
  const price = Number(meta.expectedPrice) || 0;
  const [dist, relations] = await Promise.all([needPaymentDistribution(slug), needRelations(n.category, slug)]);
  return {
    paymentDistribution: dist.rows,
    paymentCount: dist.count,
    relatedProducts: relations.relatedProducts,
    similarNeeds: relations.similarNeeds,
    slug: n.slug,
    category: n.category ?? "نیاز",
    tag: safeSolutionStatus || n.category || "نیاز",
    title: n.title,
    description: n.description,
    author: n.author?.name?.trim() || "کاربر رواج",
    rank: "—",
    supportCount: n.wantsCount,
    testers: n.testersCount,
    payers: n.willingToPayCount,
    followers: n.followerCount,
    medianPrice: price,
    weeklyGrowth: 0,
    collectedAmount: n.collectedAmount,
    introducedAt: faNeedDate(n.createdAt),
    lastUpdate: faNeedDate(n.updatedAt),
    currentSolution: n.currentSolution,
    audience: n.audience,
    stage: n.stage,
    problem: n.problem,
    solution: n.solution,
    demoUrl: n.demoUrl,
    urgency: typeof meta.urgency === "string" ? meta.urgency : null,
    tags: Array.isArray(meta.tags) ? meta.tags.map(String).filter(Boolean) : [],
    referenceUrl: typeof meta.referenceUrl === "string" ? meta.referenceUrl : null,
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

export async function dbCreateNeed(input: NeedSubmission, authorUserId?: string) {
  const slug = await uniqueSlug(slugify(input.slug?.trim() ? input.slug : input.title));
  return prisma.need.create({
    data: {
      slug,
      title: input.title,
      description: input.description,
      category: input.category || null,
      audience: input.targetAudience || null,
      currentSolution: input.problemContext || input.solution || null,
      status: ReviewStatus.pending_review,
      stage: input.stage || null,
      problem: input.problem || null,
      solution: input.solution || null,
      demoUrl: input.demoUrl || null,
      authorUserId: authorUserId ?? null,
      metadata: {
        summary: input.summary?.trim() || input.subtitle?.trim() || null,
        subtitle: input.summary?.trim() || input.subtitle?.trim() || null,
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
      },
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
  fields: { title?: string; description?: string; category?: string; coverUrl?: string },
) {
  const n = await prisma.need.findUnique({ where: { slug }, select: { authorUserId: true, metadata: true } });
  if (!n) return { ok: false as const, status: 404, error: "Need not found" };
  if (n.authorUserId !== userId) return { ok: false as const, status: 403, error: "Not your need" };
  const meta = (n.metadata ?? {}) as Record<string, unknown>;
  const data: { title?: string; description?: string; category?: string | null; metadata?: object } = {};
  if (typeof fields.title === "string" && fields.title.trim()) data.title = fields.title.trim();
  if (typeof fields.description === "string") data.description = fields.description.trim();
  if (typeof fields.category === "string") data.category = fields.category.trim() || null;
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
    data.metadata = meta as object;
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
