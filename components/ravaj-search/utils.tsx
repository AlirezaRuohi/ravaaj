import type { ReactNode } from "react";
import {
  BadgeCheck,
  Clock3,
  HeartHandshake,
  MessageCircle,
  Lightbulb,
  TrendingUp,
  Zap,
} from "lucide-react";
import type { CategoryKey, SearchSortKey, SearchViewMode } from "@/lib/search-types";
import { normalizePublicSearchText, publicSearchTokens, searchTextSimilarity } from "@/lib/search/normalization";
import { contentTypes, ideaStageItems, numberFa } from "./config";
import type {
  BinaryFilterKey,
  CampaignDeliveryKey,
  CampaignFundingKey,
  CampaignStatusKey,
  CampaignTrustKey,
  CommonAccessKey,
  CommonReceptionKey,
  CommonStatusKey,
  ContentTypeKey,
  IdeaCollaborationKey,
  IdeaPreviewKey,
  IdeaRiskKey,
  IdeaStageKey,
  RavajSearchItem,
  RewardTypeKey,
} from "./types";

const SEARCH_SCROLL_TO_PRODUCTS_KEY = "ravaj-search-scroll-to-products";

export function requestScrollToProducts() {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(SEARCH_SCROLL_TO_PRODUCTS_KEY, "1");
}

export function shouldScrollToProducts() {
  if (typeof window === "undefined") return false;
  const requested =
    window.sessionStorage.getItem(SEARCH_SCROLL_TO_PRODUCTS_KEY) === "1";
  if (requested)
    window.sessionStorage.removeItem(SEARCH_SCROLL_TO_PRODUCTS_KEY);
  return requested;
}

export function normalizePersian(value = "") {
  return normalizePublicSearchText(value);
}

// نرمال‌سازیِ طول‌ثابت (فقط جایگزینی‌های یک‌به‌یک) تا اندیسِ تطابق با متنِ اصلی یکی بماند.
function normalizeForHighlight(value: string): string {
  return value.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک");
}

// متن را با «نوار زردِ» های‌لایت روی کلمهٔ جست‌وجوشده برمی‌گرداند (همهٔ تطابق‌ها؛ حساس‌نبودن به ی/ك و بزرگ‌وکوچک).
export function highlightMatch(text: string, query?: string): ReactNode {
  const q = (query ?? "").trim();
  if (!q || !text) return text;

  const nText = normalizeForHighlight(text);
  const nQuery = normalizeForHighlight(q);
  if (!nQuery) return text;

  let idx = nText.indexOf(nQuery);
  if (idx === -1) return text;

  const parts: ReactNode[] = [];
  let cursor = 0;
  let key = 0;
  while (idx !== -1) {
    if (idx > cursor) parts.push(text.slice(cursor, idx));
    parts.push(
      <mark
        key={key++}
        className="rounded-[0.3em] bg-amber-200 px-0.5 py-px font-black text-slate-900 [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
      >
        {text.slice(idx, idx + nQuery.length)}
      </mark>,
    );
    cursor = idx + nQuery.length;
    idx = nText.indexOf(nQuery, cursor);
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

export function isCategoryKey(value?: string): value is CategoryKey {
  return ["all", "tools", "apps", "websites", "physical", "ai"].includes(
    value ?? "",
  );
}

export function isSortKey(value?: string): value is SearchSortKey {
  return ["relevant", "newest", "engagement", "growth", "popular"].includes(
    value ?? "",
  );
}

export function isViewMode(value?: string): value is SearchViewMode {
  return value === "grid" || value === "list";
}

export function normalizeContentTypeParam(value?: string): ContentTypeKey {
  const normalized = (value ?? "").toLowerCase().trim();
  if (!normalized || ["all", "همه"].includes(normalized)) return "all";
  if (["product", "products", "محصول", "محصولات"].includes(normalized))
    return "products";
  if (["idea", "ideas", "ایده", "ایده‌ها"].includes(normalized)) return "ideas";
  if (["campaign", "campaigns", "کمپین", "کمپین‌ها", "دعوت"].includes(normalized))
    return "campaigns";
  return "all";
}

export function isIdeaStageKey(value?: string): value is IdeaStageKey {
  return ["all", "raw", "mockup", "prototype", "testable", "launch"].includes(
    value ?? "",
  );
}

export function isIdeaPreviewKey(value?: string): value is IdeaPreviewKey {
  return ["all", "demo", "mockup", "prototype"].includes(value ?? "");
}

export function isBinaryFilterKey(value?: string): value is BinaryFilterKey {
  return ["all", "yes", "no"].includes(value ?? "");
}

export function isIdeaCollaborationKey(value?: string): value is IdeaCollaborationKey {
  return ["all", "open", "interest"].includes(value ?? "");
}

export function isIdeaRiskKey(value?: string): value is IdeaRiskKey {
  return ["all", "time", "technical", "production", "license", "delivery"].includes(
    value ?? "",
  );
}

export function isRewardTypeKey(value?: string): value is RewardTypeKey {
  return [
    "all",
    "discount",
    "credit",
    "early_access",
    "free_usage",
    "special_version",
  ].includes(value ?? "");
}

export function isCampaignStatusKey(value?: string): value is CampaignStatusKey {
  return [
    "all",
    "active",
    "successful",
    "building",
    "delayed",
    "delivered",
    "ended",
  ].includes(value ?? "");
}

export function isCampaignFundingKey(value?: string): value is CampaignFundingKey {
  return ["all", "new", "growing", "near_goal", "completed"].includes(
    value ?? "",
  );
}

export function isCampaignDeliveryKey(value?: string): value is CampaignDeliveryKey {
  return ["all", "lt_1m", "1_3m", "gt_3m"].includes(value ?? "");
}

export function isCampaignTrustKey(value?: string): value is CampaignTrustKey {
  return [
    "all",
    "verified_creator",
    "reviewed",
    "contracted",
    "staged_settlement",
  ].includes(value ?? "");
}

export function isCommonStatusKey(value?: string): value is CommonStatusKey {
  return ["all", "ready", "testable", "funding", "building", "delivered"].includes(
    value ?? "",
  );
}

export function isCommonAccessKey(value?: string): value is CommonAccessKey {
  return ["all", "free", "trial", "demo", "iranian"].includes(value ?? "");
}

export function isCommonReceptionKey(value?: string): value is CommonReceptionKey {
  return ["all", "trending", "popular", "new"].includes(value ?? "");
}

export function getFilterLabel<T extends string>(
  items: { key: T; label: string }[],
  key: T,
  fallback: string,
) {
  return items.find((item) => item.key === key)?.label ?? fallback;
}

export function getItemKind(item: RavajSearchItem): Exclude<ContentTypeKey, "all"> {
  const rawKind = item.kind ?? item.type ?? item.itemType ?? item.contentType;
  const normalized = normalizeContentTypeParam(rawKind);
  return normalized === "all" ? "products" : normalized;
}

export function getItemHref(item: RavajSearchItem) {
  const kind = getItemKind(item);
  if (kind === "ideas") return `/needs/${item.id}`;
  if (kind === "campaigns") return `/hamrahi/${item.id}`;
  return `/products/${item.id}`;
}

export function getContentMeta(itemOrType: RavajSearchItem | ContentTypeKey) {
  const kind =
    typeof itemOrType === "string" ? itemOrType : getItemKind(itemOrType);
  const meta =
    contentTypes.find((item) => item.key === kind) ?? contentTypes[0];
  return {
    ...meta,
    actionLabel:
      kind === "ideas"
        ? "مشاهده نیاز"
        : kind === "campaigns"
          ? "مشاهده همراهی"
          : kind === "all"
            ? "مشاهده نتیجه"
            : "مشاهده محصول",
    saveLabel:
      kind === "ideas"
        ? "ذخیره نیاز"
        : kind === "campaigns"
          ? "ذخیره همراهی"
          : kind === "all"
            ? "ذخیره نتیجه"
            : "ذخیره محصول",
  };
}

export function normalizeStageText(value?: string) {
  return normalizePersian(value ?? "");
}

export function getIdeaStage(item: RavajSearchItem): IdeaStageKey {
  const direct = (item.ideaStage ?? item.stage ?? item.status ?? "").trim();
  if (isIdeaStageKey(direct) && direct !== "all") return direct;

  const raw = normalizeStageText(direct);
  if (
    item.isCampaignable ||
    raw.includes("لانچ") ||
    raw.includes("کمپین") ||
    raw.includes("launch") ||
    raw.includes("campaign")
  )
    return "launch";
  if (item.isTestable || raw.includes("تست") || raw.includes("test"))
    return "testable";
  if (
    item.hasPrototype ||
    raw.includes("پروتوتایپ") ||
    raw.includes("نمونه اولیه") ||
    raw.includes("prototype")
  )
    return "prototype";
  if (item.hasMockup || raw.includes("ماکاپ") || raw.includes("mockup"))
    return "mockup";
  return "raw";
}

export function getIdeaPreview(item: RavajSearchItem): IdeaPreviewKey {
  const direct = (item.ideaPreview ?? "").trim();
  if (isIdeaPreviewKey(direct) && direct !== "all") return direct;

  const raw = normalizeStageText(`${item.ideaPreview ?? ""} ${item.stage ?? ""} ${item.status ?? ""}`);
  if (item.hasDemo || raw.includes("دمو") || raw.includes("demo")) return "demo";
  if (item.hasMockup || raw.includes("ماکاپ") || raw.includes("mockup"))
    return "mockup";
  return "prototype";
}

export function getIdeaTestable(item: RavajSearchItem): BinaryFilterKey {
  return item.isTestable || ["testable", "launch"].includes(getIdeaStage(item))
    ? "yes"
    : "no";
}

export function getIdeaCollaboration(item: RavajSearchItem): IdeaCollaborationKey {
  if (item.isInterestOnly) return "interest";
  return item.isCollaborationOpen || item.isCampaignable ? "open" : "interest";
}

export function getIdeaRisk(item: RavajSearchItem): IdeaRiskKey {
  const direct = (item.riskType ?? "").trim();
  if (isIdeaRiskKey(direct) && direct !== "all") return direct;

  const raw = normalizeStageText(`${item.riskType ?? ""} ${item.description ?? ""}`);
  if (raw.includes("مجوز") || raw.includes("license")) return "license";
  if (raw.includes("تحویل") || raw.includes("delivery")) return "delivery";
  if (raw.includes("تولید") || raw.includes("production")) return "production";
  if (raw.includes("زمان") || raw.includes("time")) return "time";
  return "all";
}

export function getRewardType(item: RavajSearchItem): RewardTypeKey {
  const direct = (item.rewardType ?? "").trim();
  if (isRewardTypeKey(direct) && direct !== "all") return direct;

  const raw = normalizeStageText(`${item.rewardType ?? ""} ${item.rewardLabel ?? ""}`);
  if (raw.includes("اعتبار")) return "credit";
  if (raw.includes("زودتر") || raw.includes("early")) return "early_access";
  if (raw.includes("رایگان")) return "free_usage";
  if (raw.includes("ویژه")) return "special_version";
  return "all";
}

export function getCampaignStatus(item: RavajSearchItem): CampaignStatusKey {
  const direct = (item.campaignStatus ?? item.status ?? item.stage ?? "").trim();
  if (isCampaignStatusKey(direct) && direct !== "all") return direct;

  const raw = normalizeStageText(direct);
  if (raw.includes("پایان") || raw.includes("ended") || raw.includes("closed"))
    return "ended";
  if (raw.includes("تحویل") || raw.includes("delivered")) return "delivered";
  if (raw.includes("تاخیر") || raw.includes("تأخیر") || item.hasDelay)
    return "delayed";
  if (raw.includes("ساخت") || raw.includes("building")) return "building";
  if (
    raw.includes("موفق") ||
    raw.includes("تامین") ||
    raw.includes("تأمین") ||
    raw.includes("funded") ||
    (item.fundingPercent ?? item.progressPercent ?? 0) >= 100
  )
    return "successful";
  return "active";
}

export function getCampaignFunding(item: RavajSearchItem): CampaignFundingKey {
  const direct = (item.fundingLevel ?? "").trim();
  if (isCampaignFundingKey(direct) && direct !== "all") return direct;

  const progress = item.fundingPercent ?? item.progressPercent ?? item.growth ?? 0;
  if (progress >= 100) return "completed";
  if (progress >= 80) return "near_goal";
  if (progress >= 30) return "growing";
  return "new";
}

export function getCampaignDelivery(item: RavajSearchItem): CampaignDeliveryKey {
  const direct = (item.deliveryTime ?? "").trim();
  if (isCampaignDeliveryKey(direct) && direct !== "all") return direct;
  return "all";
}

export function getCampaignTrust(item: RavajSearchItem): CampaignTrustKey {
  const direct = (item.trustLevel ?? "").trim();
  if (isCampaignTrustKey(direct) && direct !== "all") return direct;
  if (item.isVerified && item.trustLevel === "verified_creator") return "verified_creator";
  return "all";
}

export function getCampaignDelay(item: RavajSearchItem): BinaryFilterKey {
  return item.hasDelay || getCampaignStatus(item) === "delayed" ? "yes" : "no";
}

export function getCommonStatus(item: RavajSearchItem): CommonStatusKey {
  const direct = (item.statusGroup ?? "").trim();
  if (isCommonStatusKey(direct) && direct !== "all") return direct;

  const kind = getItemKind(item);
  if (kind === "ideas") {
    return getIdeaTestable(item) === "yes" ? "testable" : "ready";
  }
  if (kind === "campaigns") {
    const status = getCampaignStatus(item);
    if (status === "building" || status === "delayed") return "building";
    if (status === "delivered" || status === "ended") return "delivered";
    return "funding";
  }
  return "ready";
}

export function getCommonAccess(item: RavajSearchItem): CommonAccessKey {
  const direct = (item.accessType ?? "").trim();
  if (isCommonAccessKey(direct) && direct !== "all") return direct;

  const kind = getItemKind(item);
  if (item.isFree) return "free";
  if (item.hasTrial) return "trial";
  if (kind === "ideas" && (item.hasDemo || getIdeaPreview(item) === "demo")) return "demo";
  if (item.isIranian) return "iranian";
  return "all";
}

export function getCommonReception(item: RavajSearchItem): CommonReceptionKey {
  const direct = (item.reception ?? "").trim();
  if (isCommonReceptionKey(direct) && direct !== "all") return direct;

  const createdAt = new Date(item.createdAt).getTime();
  const now = Date.now();
  const ageDays = Number.isFinite(createdAt)
    ? (now - createdAt) / (1000 * 60 * 60 * 24)
    : 999;
  if (ageDays <= 21) return "new";
  if (item.growth >= 25) return "trending";
  if (item.popularity >= 85) return "popular";
  return "all";
}

export function formatMetricValue(value?: number | string, fallback = "—") {
  if (typeof value === "number") return numberFa.format(value);
  if (typeof value === "string" && value.trim()) return value;
  return fallback;
}

export function getIdeaStageLabel(item: RavajSearchItem) {
  return (
    ideaStageItems.find((stage) => stage.key === getIdeaStage(item))?.label ??
    "نیاز"
  );
}

export function getCampaignDeliveryLabel(item: RavajSearchItem) {
  if (item.deliveryLabel?.trim()) return item.deliveryLabel;

  if (getCampaignDelay(item) === "yes") return "با تأخیر";

  const status = getCampaignStatus(item);
  if (status === "delivered") return "تحویل‌شده";
  if (status === "ended") return "پایان‌یافته";

  const delivery = getCampaignDelivery(item);
  if (delivery === "lt_1m") return "کمتر از ۱ ماه";
  if (delivery === "gt_3m") return "بیشتر از ۳ ماه";
  return "۱ تا ۳ ماه";
}

export function getCardMetrics(item: RavajSearchItem) {
  const kind = getItemKind(item);

  if (kind === "ideas") {
    const interested = item.interestedCount ?? item.popularity;
    const testers = item.testerCount ?? (item.isTestable ? item.comments : 0);
    const feedback = item.feedbackCount ?? item.comments;

    return [
      {
        key: "stage",
        value: getIdeaStageLabel(item),
        label: "مرحله",
        icon: <Lightbulb className="mx-auto mb-1 h-4 w-4 text-violet-700" />,
        tone: "rounded-2xl bg-violet-50 p-1.5 text-violet-700",
      },
      {
        key: "interested",
        value: numberFa.format(interested),
        label: "همراه",
        icon: <HeartHandshake className="mx-auto mb-1 h-4 w-4 text-orange-500" />,
        tone: "rounded-2xl bg-orange-50 p-1.5 text-orange-600",
      },
      {
        key: testers > 0 ? "testers" : "feedback",
        value: numberFa.format(testers > 0 ? testers : feedback),
        label: testers > 0 ? "تستر" : "بازخورد",
        icon: testers > 0 ? (
          <BadgeCheck className="mx-auto mb-1 h-4 w-4 text-emerald-600" />
        ) : (
          <MessageCircle className="mx-auto mb-1 h-4 w-4 text-violet-700" />
        ),
        tone: testers > 0
          ? "rounded-2xl bg-emerald-50 p-1.5 text-emerald-600"
          : "rounded-2xl bg-slate-50 p-1.5 text-slate-600",
      },
    ];
  }

  if (kind === "campaigns") {
    const progress = item.fundingPercent ?? item.progressPercent ?? item.growth;
    const supporters = item.supporters ?? item.backers ?? item.comments;

    return [
      {
        key: "progress",
        value: `${numberFa.format(progress)}٪`,
        label: "پیشرفت",
        icon: <TrendingUp className="mx-auto mb-1 h-4 w-4" />,
        tone: "rounded-2xl bg-emerald-50 p-1.5 text-emerald-600",
      },
      {
        key: "supporters",
        value: numberFa.format(supporters),
        label: "همراه",
        icon: <HeartHandshake className="mx-auto mb-1 h-4 w-4 text-violet-700" />,
        tone: "rounded-2xl bg-violet-50 p-1.5 text-violet-700",
      },
      {
        key: "delivery",
        value: getCampaignDeliveryLabel(item),
        label: "تحویل",
        icon: <Clock3 className="mx-auto mb-1 h-4 w-4 text-orange-500" />,
        tone: "rounded-2xl bg-orange-50 p-1.5 text-orange-600",
      },
    ];
  }

  return [
    {
      key: "engagement",
      value: numberFa.format(item.popularity),
      label: "تعامل",
      icon: <HeartHandshake className="mx-auto mb-1 h-4 w-4 text-violet-700" />,
      tone: "rounded-2xl bg-slate-50 p-1.5 text-slate-600",
    },
    {
      key: "comments",
      value: numberFa.format(item.comments),
      label: "نظر",
      icon: <MessageCircle className="mx-auto mb-1 h-4 w-4 text-violet-700" />,
      tone: "rounded-2xl bg-slate-50 p-1.5 text-slate-600",
    },
    {
      key: "growth",
      value: `+${numberFa.format(item.growth)}٪`,
      label: "رشد",
      icon: <TrendingUp className="mx-auto mb-1 h-4 w-4" />,
      tone: "rounded-2xl bg-emerald-50 p-1.5 text-emerald-600",
    },
  ];
}

export function scoreItem(item: RavajSearchItem, query: string) {
  const q = normalizePublicSearchText(query);
  if (!q) return item.isFeatured ? 1000 : item.popularity;

  const title = normalizePublicSearchText(item.title);
  const subtitle = normalizePublicSearchText(item.subtitle);
  const description = normalizePublicSearchText(item.description);
  const tags = item.tags.map(normalizePublicSearchText).filter(Boolean);
  const keywords = item.keywords.map(normalizePublicSearchText).filter(Boolean);
  const tokens = publicSearchTokens(q);
  const searchableText = [title, subtitle, description, ...tags, ...keywords].join(" ");

  let relevance = 0;
  if (title === q) relevance = 1400;
  else if (title.startsWith(q)) relevance = 1100;
  else if (title.includes(q)) relevance = 900;
  else {
    if (subtitle === q) relevance += 620;
    else if (subtitle.includes(q)) relevance += 360;
    if (tags.some((tag) => tag === q)) relevance += 520;
    else if (tags.some((tag) => tag.includes(q))) relevance += 300;
    if (keywords.some((keyword) => keyword === q)) relevance += 480;
    else if (keywords.some((keyword) => keyword.includes(q))) relevance += 260;
    if (description.includes(q)) relevance += 180;

    const allTokensMatch = tokens.length > 0 && tokens.every((token) => searchableText.includes(token));
    if (allTokensMatch) relevance += 320;
    for (const token of tokens) {
      if (title.includes(token)) relevance += 85;
      else if (subtitle.includes(token)) relevance += 45;
      else if (tags.some((tag) => tag.includes(token))) relevance += 40;
      else if (keywords.some((keyword) => keyword.includes(token))) relevance += 30;
      else if (description.includes(token)) relevance += 14;
    }

    if (q.length >= 3) {
      const titleSimilarity = searchTextSimilarity(title, q);
      const keywordSimilarity = Math.max(
        0,
        ...keywords.slice(0, 12).map((keyword) => searchTextSimilarity(keyword, q)),
      );
      if (titleSimilarity >= 0.42) relevance += titleSimilarity * 360;
      if (keywordSimilarity >= 0.5) relevance += keywordSimilarity * 130;
    }
  }

  // Engagement is only a tie-breaker. It must never outrank a stronger text match.
  const engagementTieBreaker = Math.min(
    24,
    Math.log1p(Math.max(0, item.popularity)) * 2 + Math.min(8, Math.max(0, item.growth) / 10),
  );
  return relevance + engagementTieBreaker;
}

export function buildSearchHref(
  params: Record<string, string | number | boolean | undefined>,
) {
  const urlParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "" || value === false) return;
    urlParams.set(key, String(value));
  });
  const queryString = urlParams.toString();
  return queryString ? `/search?${queryString}` : "/search";
}