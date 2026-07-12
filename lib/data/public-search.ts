import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { SearchableItem } from "@/lib/search-types";

const PUBLIC_REVIEW_STATUSES: ReviewStatus[] = [ReviewStatus.approved, ReviewStatus.published];

type AnyJson = Record<string, unknown>;

type SearchCategory = Exclude<SearchableItem["category"], "all">;
type VisualIcon = SearchableItem["visual"]["icon"];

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

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean).slice(0, 8);
}

function mapCategory(value: unknown): SearchCategory {
  const text = String(value ?? "").toLowerCase();
  if (/app|mobile|اپ|موبایل/.test(text)) return "apps";
  if (/web|site|saas|وب|سایت/.test(text)) return "websites";
  if (/physical|hardware|gadget|محصول فیزیکی|سخت|گجت|کالا/.test(text)) return "physical";
  if (/ai|هوش|مصنوعی/.test(text)) return "ai";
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
  return (date ?? new Date()).toISOString();
}

function normalizeReception(createdAt: Date, popularity: number): SearchableItem["reception"] {
  const ageDays = (Date.now() - createdAt.getTime()) / 86_400_000;
  if (ageDays <= 14) return "new";
  if (popularity >= 20) return "popular";
  return "trending";
}

export async function dbListPublicSearchItems(): Promise<SearchableItem[]> {
  const [products, needs, campaigns] = await Promise.all([
    prisma.product.findMany({
      where: { status: { in: PUBLIC_REVIEW_STATUSES } },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { discussions: true } } },
    }),
    prisma.need.findMany({
      where: { status: { in: PUBLIC_REVIEW_STATUSES } },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { discussions: true } } },
    }),
    prisma.campaign.findMany({
      where: { status: { in: PUBLIC_REVIEW_STATUSES } },
      orderBy: { createdAt: "desc" },
      include: {
        creator: { select: { creator: { select: { status: true, verification: true, trustLevel: true } } } },
        _count: { select: { discussions: true } },
      },
    }),
  ]);

  const productItems: SearchableItem[] = products.map((p) => {
    const meta = asObject(p.metadata);
    const tags = asStringArray(p.tags).length ? asStringArray(p.tags) : asStringArray(meta.tags);
    const category = mapCategory(p.kind ?? p.category ?? meta.kind ?? meta.category);
    const comments = p._count.discussions;
    const popularity = p.reactionCount + p.saveCount + p.followCount + comments;
    return {
      id: p.slug,
      kind: "products",
      title: p.title,
      subtitle: p.tagline ?? p.category ?? "محصول رواج",
      description: p.description ?? p.tagline ?? "",
      category,
      tags,
      keywords: [p.title, p.tagline, p.description, p.category, p.creatorName, ...tags].filter(Boolean).map(String),
      priceLabel: p.priceLabel ?? (p.priceAmount ? p.priceAmount.toLocaleString("fa-IR") : ""),
      views: p.viewCount,
      comments,
      growth: p.followCount + p.saveCount,
      popularity,
      createdAt: iso(p.publishedAt ?? p.createdAt),
      isVerified: p.status === "published" || p.status === "approved",
      isFeatured: popularity >= 10,
      isIranian: true,
      isFree: p.priceType === "free" || p.priceAmount === 0,
      hasTrial: Boolean(meta.hasTrial ?? meta.demoUrl ?? p.demoUrl),
      statusGroup: "ready",
      accessType: p.priceType === "free" || p.priceAmount === 0 ? "free" : p.demoUrl ? "demo" : "iranian",
      reception: normalizeReception(p.createdAt, popularity),
      visual: { from: "from-violet-700", to: "to-purple-500", icon: mapVisual(p.kind ?? p.category, "check") },
    };
  });

  const needItems: SearchableItem[] = needs.map((n) => {
    const meta = asObject(n.metadata);
    const tags = asStringArray(meta.tags);
    const comments = n._count.discussions;
    const popularity = n.wantsCount + n.testersCount + n.willingToPayCount + comments;
    const hasIdea = Boolean(n.stage || n.solution || n.demoUrl || n.readinessScore);
    return {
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
      isVerified: n.status === "published" || n.status === "approved",
      isFeatured: popularity >= 10,
      isIranian: true,
      hasTrial: Boolean(n.demoUrl),
      ideaStage: (hasIdea ? n.stage || "prototype" : "raw") as SearchableItem["ideaStage"],
      ideaPreview: n.demoUrl ? "demo" : hasIdea ? "prototype" : "mockup",
      hasDemo: Boolean(n.demoUrl),
      hasMockup: hasIdea,
      hasPrototype: hasIdea,
      isTestable: n.testersCount > 0 || Boolean(n.demoUrl),
      isCampaignable: n.willingToPayCount > 0 || n.collectedAmount > 0,
      isCollaborationOpen: Boolean(meta.isCollaborationOpen ?? meta.openToCollaboration ?? meta.allowCollaboration),
      isInterestOnly: !hasIdea,
      riskType: (["time", "technical", "production", "license", "delivery"].includes(asString(meta.riskType))
        ? asString(meta.riskType)
        : undefined) as SearchableItem["riskType"],
      rewardType: (["discount", "credit", "early_access", "free_usage", "special_version"].includes(asString(meta.rewardType))
        ? asString(meta.rewardType)
        : undefined) as SearchableItem["rewardType"],
      rewardLabel: asString(meta.rewardLabel),
      interestedCount: n.wantsCount,
      testerCount: n.testersCount,
      willingToPayCount: n.willingToPayCount,
      statusGroup: hasIdea ? "testable" : "ready",
      accessType: n.demoUrl ? "demo" : "iranian",
      reception: normalizeReception(n.createdAt, popularity),
      visual: { from: "from-emerald-500", to: "to-violet-500", icon: mapVisual(n.category, "rhino") },
    };
  });

  const campaignItems: SearchableItem[] = campaigns.map((c) => {
    const meta = asObject(c.metadata);
    const tags = asStringArray(meta.tags);
    const comments = c._count.discussions;
    const goal = c.targetAmount ?? asNumber(meta.goal, 0);
    const raised = c.currentAmount ?? 0;
    const percent = goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
    const popularity = c.supporterCount + comments + Math.round(raised / 100_000);
    let fundingLevel: SearchableItem["fundingLevel"] = "new";
    if (percent >= 100) fundingLevel = "completed";
    else if (percent >= 75) fundingLevel = "near_goal";
    else if (percent > 0) fundingLevel = "growing";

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
    const deliveryTime: SearchableItem["deliveryTime"] = deliveryDays == null
      ? undefined
      : deliveryDays <= 30
        ? "lt_1m"
        : deliveryDays <= 90
          ? "1_3m"
          : "gt_3m";
    const creatorProfile = c.creator?.creator;
    const trustLevel: SearchableItem["trustLevel"] = Boolean(meta.stagedSettlement ?? meta.milestoneSettlement)
      ? "staged_settlement"
      : Boolean(meta.contractId ?? meta.contractSignedAt ?? meta.hasContract)
        ? "contracted"
        : creatorProfile?.verification === "verified" || creatorProfile?.status === "approved"
          ? "verified_creator"
          : "reviewed";
    const hasDelay = Boolean(c.deliveryDate && c.deliveryDate.getTime() < Date.now() && campaignStatus !== "delivered");
    return {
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
      isVerified: c.status === "published" || c.status === "approved",
      isFeatured: percent >= 50 || popularity >= 10,
      isIranian: true,
      hasTrial: Boolean(meta.demoUrl),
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
      rewardType: (["discount", "credit", "early_access", "free_usage", "special_version"].includes(asString(meta.rewardType))
        ? asString(meta.rewardType)
        : undefined) as SearchableItem["rewardType"],
      statusGroup: "funding",
      accessType: "iranian",
      reception: normalizeReception(c.createdAt, popularity),
      visual: { from: "from-orange-400", to: "to-violet-500", icon: mapVisual(c.type ?? meta.category, "box") },
    };
  });

  return [...productItems, ...needItems, ...campaignItems];
}
