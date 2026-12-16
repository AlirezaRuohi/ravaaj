"use client";

import { getSearchCategoryLabel } from "@/lib/search/category-taxonomy";
import { recordSearchGap } from "@/lib/search/discovery-telemetry";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  Grid3X3,
  LayoutGrid,
  List,
  LoaderCircle,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  AdvancedToggle,
  ContentTypePill,
  FeaturedResultCard,
  MiniDropdown,
  ProductCard,
  SearchBannerGraphic,
  SidebarFilter,
} from "./ravaj-search";
import {
  INITIAL_REST_RESULTS_COUNT,
  LOAD_MORE_RESULTS_COUNT,
  campaignDelayItems,
  campaignDeliveryItems,
  campaignFundingItems,
  campaignStatusItems,
  campaignTrustItems,
  categories,
  commonAccessItems,
  commonReceptionItems,
  commonStatusItems,
  contentTypes,
  ideaCollaborationItems,
  ideaPreviewItems,
  ideaRiskItems,
  ideaStageItems,
  ideaTestableItems,
  numberFa,
  quickSearchesByType,
  rewardTypeItems,
  sidebarPopularByType,
  sortItems,
} from "./ravaj-search/config";
import {
  buildSearchHref,
  getCampaignDelay,
  getCampaignDelivery,
  getCampaignFunding,
  getCampaignStatus,
  getCampaignTrust,
  getCommonAccess,
  getCommonReception,
  getCommonStatus,
  getContentMeta,
  getFilterLabel,
  getIdeaCollaboration,
  getIdeaPreview,
  getIdeaRisk,
  getIdeaStage,
  getIdeaTestable,
  getItemKind,
  getRewardType,
  isBinaryFilterKey,
  isCampaignDeliveryKey,
  isCampaignFundingKey,
  isCampaignStatusKey,
  isCampaignTrustKey,
  isCategoryKey,
  isCommonAccessKey,
  isCommonReceptionKey,
  isCommonStatusKey,
  isIdeaCollaborationKey,
  isIdeaPreviewKey,
  isIdeaRiskKey,
  isIdeaStageKey,
  isRewardTypeKey,
  isSortKey,
  isViewMode,
  normalizeContentTypeParam,
  requestScrollToProducts,
  scoreItem,
  shouldScrollToProducts,
} from "./ravaj-search/utils";
import type {
  ContentTypeKey,
  ExtendedSearchParamsShape,
  RavajSearchPageProps,
} from "./ravaj-search/types";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { MAX_PUBLIC_SEARCH_QUERY_LENGTH } from "@/lib/search/normalization";
import { cleanPublicSearchParams } from "@/lib/search/query-params";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";

type MakerSearchResult = {
  id: string;
  slug: string;
  displayName: string;
  avatar: string | null;
  type: "personal" | "organization";
  bio: string | null;
  organizationType: string | null;
  industry: string | null;
  verified: boolean;
  plusBadge: boolean;
  counts: { products: number; needs: number; campaigns: number };
};

const makerTypeLabel: Record<string, string> = {
  startup: "استارتاپ",
  company: "شرکت",
  brand: "برند",
  team: "تیم",
  other: "کسب‌وکار",
};

function searchResultsKey(params?: ExtendedSearchParamsShape) {
  const cleaned = cleanPublicSearchParams(params);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(cleaned)) {
    if (value) query.set(key, value);
  }
  return query.toString();
}

export default function RavajSearchPage({
  items,
  searchPageInfo,
  searchParams,
  bannerImageSrc,
}: RavajSearchPageProps) {
  const initialQuery = searchParams?.q?.trim() ?? "";
  const [searchText, setSearchText] = useState(initialQuery);
  const q = searchText.trim();
  const initialSearchKey = searchResultsKey(searchParams);
  const requestedSearchKey = searchResultsKey({ ...searchParams, q });
  const pageSize = searchPageInfo?.pageSize ?? 60;
  const initialResults = useMemo(() => ({
    key: initialSearchKey,
    items,
    page: searchPageInfo?.page ?? 1,
    hasMore: Boolean(searchPageInfo?.hasMore),
    totals: searchPageInfo?.totals,
  }), [initialSearchKey, items, searchPageInfo?.page, searchPageInfo?.hasMore, searchPageInfo?.totals]);
  const [loadedResults, setLoadedResults] = useState(initialResults);
  const { items: loadedItems, page: loadedPage, hasMore: hasMoreServer, totals: loadedTotals } = loadedResults;
  const [loadingMoreServer, setLoadingMoreServer] = useState(false);
  const [liveSearchStatus, setLiveSearchStatus] = useState<"idle" | "loading" | "error">("idle");
  const moreResultsRequest = useRef<AbortController | null>(null);
  const lastEmptySearch = useRef("");
  const [makerResults, setMakerResults] = useState<MakerSearchResult[]>([]);
  const [makersLoading, setMakersLoading] = useState(false);

  const params = searchParams as ExtendedSearchParamsShape | undefined;
  const contentType = normalizeContentTypeParam(
    params?.type ?? params?.content ?? params?.kind,
  );
  const selectedContentType = getContentMeta(contentType);
  const category = isCategoryKey(params?.category) ? params.category : "all";
  const sort = isSortKey(params?.sort) ? params.sort : "relevant";
  const view = isViewMode(params?.view) ? params.view : "grid";
  const onlyIranian = contentType === "products" && params?.iranian === "1";
  const onlyFree = contentType === "products" && params?.free === "1";
  const onlyTrial = contentType === "products" && params?.trial === "1";
  const ideaStage =
    contentType === "ideas" && isIdeaStageKey(params?.idea_stage)
      ? params.idea_stage
      : "all";
  const ideaPreview =
    contentType === "ideas" && isIdeaPreviewKey(params?.idea_preview)
      ? params.idea_preview
      : "all";
  const ideaTestable =
    contentType === "ideas" && isBinaryFilterKey(params?.idea_testable)
      ? params.idea_testable
      : "all";
  const ideaCollaboration =
    contentType === "ideas" && isIdeaCollaborationKey(params?.idea_collaboration)
      ? params.idea_collaboration
      : "all";
  const ideaRisk =
    contentType === "ideas" && isIdeaRiskKey(params?.idea_risk)
      ? params.idea_risk
      : "all";
  const rewardType =
    (contentType === "all" || contentType === "ideas" || contentType === "campaigns") &&
    isRewardTypeKey(params?.reward_type)
      ? params.reward_type
      : "all";
  const campaignStatus =
    contentType === "campaigns" && isCampaignStatusKey(params?.campaign_status)
      ? params.campaign_status
      : "all";
  const campaignFunding =
    contentType === "campaigns" && isCampaignFundingKey(params?.campaign_funding)
      ? params.campaign_funding
      : "all";
  const campaignDelivery =
    contentType === "campaigns" && isCampaignDeliveryKey(params?.campaign_delivery)
      ? params.campaign_delivery
      : "all";
  const campaignTrust =
    contentType === "campaigns" && isCampaignTrustKey(params?.campaign_trust)
      ? params.campaign_trust
      : "all";
  const campaignDelayed =
    contentType === "campaigns" && isBinaryFilterKey(params?.delayed)
      ? params.delayed
      : "all";
  const commonStatus =
    contentType === "all" && isCommonStatusKey(params?.status_group)
      ? params.status_group
      : "all";
  const commonAccess =
    contentType === "all" && isCommonAccessKey(params?.access_type)
      ? params.access_type
      : "all";
  const commonReception =
    contentType === "all" && isCommonReceptionKey(params?.reception)
      ? params.reception
      : "all";
  const [visibleCount, setVisibleCount] = useState(INITIAL_REST_RESULTS_COUNT);
  const [savedItems, setSavedItems] = useState<Set<string>>(new Set());
  const [openAdvancedDropdown, setOpenAdvancedDropdown] = useState<
    string | null
  >(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const searchInputId = useId();
  const mobileFilterPanelId = useId();
  const mobileFilterButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileFilterCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const productsSectionRef = useRef<HTMLElement | null>(null);
  const resultsPanelRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shrinkTimeoutRef = useRef<number | null>(null);
  const [exitingItemIds, setExitingItemIds] = useState<Set<string>>(new Set());
  const [revealFromIndex, setRevealFromIndex] = useState(
    Number.POSITIVE_INFINITY,
  );
  const isShrinkingResults = exitingItemIds.size > 0;

  useEffect(() => scheduleEffectTask(() => {
    setSearchText(initialQuery);
    setLiveSearchStatus("idle");
  }), [initialQuery]);

  useEffect(() => {
    const term = initialQuery || (category === "all" ? "" : getSearchCategoryLabel(category));
    if (!term || searchPageInfo?.totals.all !== 0 || lastEmptySearch.current === term) return;
    lastEmptySearch.current = term;
    recordSearchGap(term, "global", initialQuery ? "query" : "category");
  }, [category, initialQuery, searchPageInfo?.totals.all]);

  useEffect(() => {
    if (requestedSearchKey === initialSearchKey) {
      return scheduleEffectTask(() => {
        setLoadedResults(initialResults);
        setLiveSearchStatus("idle");
      });
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLiveSearchStatus("loading");
      const liveParams = new URLSearchParams(requestedSearchKey);
      liveParams.set("page", "1");
      liveParams.set("pageSize", String(pageSize));

      try {
        const response = await fetch(`/api/search/items?${liveParams.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("دریافت نتایج جست‌وجو ناموفق بود.");
        const data = (await response.json()) as {
          items?: typeof loadedItems;
          page?: number;
          hasMore?: boolean;
          totals?: NonNullable<RavajSearchPageProps["searchPageInfo"]>["totals"];
        };
        if (controller.signal.aborted) return;
        setLoadedResults({
          key: requestedSearchKey,
          items: Array.isArray(data.items) ? data.items : [],
          page: Number(data.page ?? 1),
          hasMore: Boolean(data.hasMore),
          totals: data.totals,
        });
        if (q && data.totals?.all === 0 && lastEmptySearch.current !== q) {
          lastEmptySearch.current = q;
          recordSearchGap(q, "global");
        }
        setVisibleCount(INITIAL_REST_RESULTS_COUNT);
        setRevealFromIndex(Number.POSITIVE_INFINITY);
        setLiveSearchStatus("idle");
      } catch (error) {
        if (controller.signal.aborted) return;
        setLiveSearchStatus("error");
        console.warn("[search] live query failed", error);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [initialResults, initialSearchKey, pageSize, q, requestedSearchKey]);

  useEffect(() => () => moreResultsRequest.current?.abort(), [initialResults, pageSize, requestedSearchKey]);

  useEffect(() => {
    if (q.length < 2) {
      return scheduleEffectTask(() => {
        setMakerResults([]);
        setMakersLoading(false);
      });
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setMakersLoading(true);
      try {
        const response = await fetch(`/api/search/makers?q=${encodeURIComponent(q)}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("دریافت سازندگان ناموفق بود.");
        const data = await response.json() as { items?: MakerSearchResult[] };
        if (!controller.signal.aborted) setMakerResults(Array.isArray(data.items) ? data.items : []);
      } catch {
        if (!controller.signal.aborted) setMakerResults([]);
      } finally {
        if (!controller.signal.aborted) setMakersLoading(false);
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [q]);

  useEffect(() => {
    return () => {
      if (shrinkTimeoutRef.current) {
        window.clearTimeout(shrinkTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => scheduleEffectTask(() => {
    if (shrinkTimeoutRef.current) {
      window.clearTimeout(shrinkTimeoutRef.current);
      shrinkTimeoutRef.current = null;
    }
    setExitingItemIds(new Set());
    setVisibleCount(INITIAL_REST_RESULTS_COUNT);
    setRevealFromIndex(Number.POSITIVE_INFINITY);
  }), [
    initialQuery,
    contentType,
    category,
    sort,
    view,
    onlyIranian,
    onlyFree,
    onlyTrial,
    ideaStage,
    ideaPreview,
    ideaTestable,
    ideaCollaboration,
    ideaRisk,
    rewardType,
    campaignStatus,
    campaignFunding,
    campaignDelivery,
    campaignTrust,
    campaignDelayed,
    commonStatus,
    commonAccess,
    commonReception,
  ]);

  useEffect(() => {
    if (!shouldScrollToProducts()) return;

    const scrollToProducts = () => {
      const target = resultsPanelRef.current ?? productsSectionRef.current;
      if (!target) return;

      const headerOffset = window.innerWidth < 640 ? 84 : window.innerWidth < 1024 ? 92 : 112;
      const targetTop = target.getBoundingClientRect().top + window.scrollY - headerOffset;

      window.scrollTo({
        top: Math.max(targetTop, 0),
        behavior: "smooth",
      });
    };

    requestAnimationFrame(() => {
      scrollToProducts();
      window.setTimeout(scrollToProducts, 90);
    });
  }, [
    initialQuery,
    contentType,
    category,
    sort,
    view,
    onlyIranian,
    onlyFree,
    onlyTrial,
    ideaStage,
    ideaPreview,
    ideaTestable,
    ideaCollaboration,
    ideaRisk,
    rewardType,
    campaignStatus,
    campaignFunding,
    campaignDelivery,
    campaignTrust,
    campaignDelayed,
    commonStatus,
    commonAccess,
    commonReception,
  ]);

  const contentTypeCounts = useMemo(() => {
    return contentTypes.reduce(
      (acc, item) => {
        acc[item.key] =
          item.key === "all"
            ? (loadedTotals?.all ?? loadedItems.length)
            : (loadedTotals?.[item.key] ?? loadedItems.filter((searchItem) => getItemKind(searchItem) === item.key).length);
        return acc;
      },
      { all: 0, products: 0, ideas: 0, campaigns: 0 } as Record<ContentTypeKey, number>,
    );
  }, [loadedItems, loadedTotals]);

  /* eslint-disable react-hooks/preserve-manual-memoization -- intentional cache for a potentially large public result set */
  const scoredItems = useMemo(() => {
    return loadedItems
      .map((item) => ({ item, score: scoreItem(item, q) }))
      .filter(({ item, score }) => {
        const itemKind = getItemKind(item);
        if (contentType !== "all" && itemKind !== contentType) return false;
        if (q && score <= 0) return false;
        if (category !== "all" && item.category !== category) return false;

        if (contentType === "all") {
          if (commonStatus !== "all" && getCommonStatus(item) !== commonStatus)
            return false;
          if (commonAccess !== "all" && getCommonAccess(item) !== commonAccess)
            return false;
          if (
            commonReception !== "all" &&
            getCommonReception(item) !== commonReception
          )
            return false;
          if (rewardType !== "all") {
            if (itemKind === "products" || getRewardType(item) !== rewardType)
              return false;
          }
        }

        if (contentType === "products") {
          if (onlyIranian && !item.isIranian) return false;
          if (onlyFree && !item.isFree) return false;
          if (onlyTrial && !item.hasTrial) return false;
        }

        if (contentType === "ideas") {
          if (ideaStage !== "all" && getIdeaStage(item) !== ideaStage)
            return false;
          if (ideaPreview !== "all" && getIdeaPreview(item) !== ideaPreview)
            return false;
          if (
            ideaTestable !== "all" &&
            getIdeaTestable(item) !== ideaTestable
          )
            return false;
          if (
            ideaCollaboration !== "all" &&
            getIdeaCollaboration(item) !== ideaCollaboration
          )
            return false;
          if (ideaRisk !== "all" && getIdeaRisk(item) !== ideaRisk)
            return false;
          if (rewardType !== "all" && getRewardType(item) !== rewardType)
            return false;
        }

        if (contentType === "campaigns") {
          if (
            campaignStatus !== "all" &&
            getCampaignStatus(item) !== campaignStatus
          )
            return false;
          if (
            campaignFunding !== "all" &&
            getCampaignFunding(item) !== campaignFunding
          )
            return false;
          if (
            rewardType !== "all" &&
            getRewardType(item) !== rewardType
          )
            return false;
          if (
            campaignDelivery !== "all" &&
            getCampaignDelivery(item) !== campaignDelivery
          )
            return false;
          if (
            campaignTrust !== "all" &&
            getCampaignTrust(item) !== campaignTrust
          )
            return false;
          if (
            campaignDelayed !== "all" &&
            getCampaignDelay(item) !== campaignDelayed
          )
            return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sort === "newest")
          return (
            new Date(b.item.createdAt).getTime() -
            new Date(a.item.createdAt).getTime()
          );
        if (sort === "engagement") return b.item.popularity - a.item.popularity;
        if (sort === "growth") return b.item.growth - a.item.growth;
        if (sort === "popular") return b.item.popularity - a.item.popularity;
        return b.score - a.score;
      });
  }, [
    loadedItems,
    q,
    contentType,
    category,
    onlyIranian,
    onlyFree,
    onlyTrial,
    ideaStage,
    ideaPreview,
    ideaTestable,
    ideaCollaboration,
    ideaRisk,
    rewardType,
    campaignStatus,
    campaignFunding,
    campaignDelivery,
    campaignTrust,
    campaignDelayed,
    commonStatus,
    commonAccess,
    commonReception,
    sort,
  ]);
  /* eslint-enable react-hooks/preserve-manual-memoization */

  const bestMatch = scoredItems[0]?.item;
  const restItems = bestMatch
    ? scoredItems.slice(1).map(({ item }) => item)
    : [];
  const visibleItems = restItems.slice(0, visibleCount);
  const canLoadMore = visibleCount < restItems.length || hasMoreServer;
  const canShowLess = visibleCount > INITIAL_REST_RESULTS_COUNT;
  const shouldShowResultsFooter = canLoadMore || canShowLess || (!canLoadMore && !!bestMatch);
  const footerItemsCount =
    (canLoadMore ? 1 : 0) +
    (canShowLess ? 1 : 0) +
    (!canLoadMore && bestMatch ? 1 : 0);

  const handleLoadMoreResults = async () => {
    if (visibleCount < restItems.length) {
      setRevealFromIndex(visibleCount);
      setVisibleCount(
        Math.min(visibleCount + LOAD_MORE_RESULTS_COUNT, restItems.length),
      );
      return;
    }
    if (!hasMoreServer || loadedResults.key !== requestedSearchKey || moreResultsRequest.current) return;
    const controller = new AbortController();
    moreResultsRequest.current = controller;
    setLoadingMoreServer(true);
    try {
      const nextPage = loadedPage + 1;
      const nextParams = new URLSearchParams(requestedSearchKey);
      nextParams.set("page", String(nextPage));
      nextParams.set("pageSize", String(pageSize));
      if (loadedTotals) nextParams.set("includeTotals", "false");
      const response = await fetch(
        `/api/search/items?${nextParams.toString()}`,
        { cache: "no-store", signal: controller.signal },
      );
      if (!response.ok) throw new Error("دریافت نتایج بیشتر ناموفق بود.");
      const data = (await response.json()) as {
        items?: typeof loadedItems;
        page?: number;
        hasMore?: boolean;
        totals?: NonNullable<RavajSearchPageProps["searchPageInfo"]>["totals"];
      };
      if (controller.signal.aborted) return;
      const incoming = Array.isArray(data.items) ? data.items : [];
      setLoadedResults((current) => {
        if (current !== loadedResults) return current;
        const seen = new Set(current.items.map((item) => `${getItemKind(item)}:${item.id}`));
        return {
          ...current,
          items: [
            ...current.items,
            ...incoming.filter((item) => !seen.has(`${getItemKind(item)}:${item.id}`)),
          ],
          page: Number(data.page ?? nextPage),
          hasMore: Boolean(data.hasMore),
          totals: data.totals ?? current.totals,
        };
      });
      setRevealFromIndex(visibleCount);
      setVisibleCount((current) => current + LOAD_MORE_RESULTS_COUNT);
    } catch (error) {
      if (!controller.signal.aborted) console.warn("[search] pagination failed", error);
    } finally {
      moreResultsRequest.current = null;
      setLoadingMoreServer(false);
    }
  };

  const scrollToLastVisibleCard = (itemId?: string) => {
    if (!itemId) return;

    const target = cardRefs.current[itemId];
    if (!target) return;

    const headerOffset =
      window.innerWidth < 640 ? 84 : window.innerWidth < 1024 ? 92 : 112;
    const targetTop =
      target.getBoundingClientRect().top + window.scrollY - headerOffset;

    window.scrollTo({
      top: Math.max(targetTop, 0),
      behavior: "smooth",
    });
  };

  const handleShowLessResults = () => {
    if (isShrinkingResults) return;
    setRevealFromIndex(Number.POSITIVE_INFINITY);

    const nextVisibleCount = Math.max(
      INITIAL_REST_RESULTS_COUNT,
      visibleCount - LOAD_MORE_RESULTS_COUNT,
    );

    if (nextVisibleCount >= visibleCount) return;

    const exitingIds = restItems
      .slice(nextVisibleCount, visibleCount)
      .map((item) => item.id);
    const lastVisibleItemId =
      restItems[Math.max(0, nextVisibleCount - 1)]?.id ?? bestMatch?.id;

    setExitingItemIds(new Set(exitingIds));

    if (shrinkTimeoutRef.current) {
      window.clearTimeout(shrinkTimeoutRef.current);
    }

    shrinkTimeoutRef.current = window.setTimeout(() => {
      setVisibleCount(nextVisibleCount);
      setExitingItemIds(new Set());
      shrinkTimeoutRef.current = null;

      window.requestAnimationFrame(() => {
        scrollToLastVisibleCard(lastVisibleItemId);
      });
    }, 360);
  };

  const resultCount = scoredItems.length;
  const selectedSort =
    sortItems.find((item) => item.key === sort)?.label ?? "مرتبط‌ترین";
  const activeQuickSearches = quickSearchesByType[contentType];
  const activeSidebarPopular = sidebarPopularByType[contentType];

  const hrefBase = {
    q: q || undefined,
    type: contentType === "all" ? undefined : contentType,
    category: category !== "all" ? category : undefined,
    sort: sort === "relevant" ? undefined : sort,
    view: view === "grid" ? undefined : view,
    iranian: contentType === "products" && onlyIranian ? "1" : undefined,
    free: contentType === "products" && onlyFree ? "1" : undefined,
    trial: contentType === "products" && onlyTrial ? "1" : undefined,
    idea_stage:
      contentType === "ideas" && ideaStage !== "all" ? ideaStage : undefined,
    idea_preview:
      contentType === "ideas" && ideaPreview !== "all"
        ? ideaPreview
        : undefined,
    idea_testable:
      contentType === "ideas" && ideaTestable !== "all"
        ? ideaTestable
        : undefined,
    idea_collaboration:
      contentType === "ideas" && ideaCollaboration !== "all"
        ? ideaCollaboration
        : undefined,
    idea_risk:
      contentType === "ideas" && ideaRisk !== "all" ? ideaRisk : undefined,
    reward_type:
      (contentType === "all" || contentType === "ideas" || contentType === "campaigns") &&
      rewardType !== "all"
        ? rewardType
        : undefined,
    campaign_status:
      contentType === "campaigns" && campaignStatus !== "all"
        ? campaignStatus
        : undefined,
    campaign_funding:
      contentType === "campaigns" && campaignFunding !== "all"
        ? campaignFunding
        : undefined,
    campaign_delivery:
      contentType === "campaigns" && campaignDelivery !== "all"
        ? campaignDelivery
        : undefined,
    campaign_trust:
      contentType === "campaigns" && campaignTrust !== "all"
        ? campaignTrust
        : undefined,
    delayed:
      contentType === "campaigns" && campaignDelayed !== "all"
        ? campaignDelayed
        : undefined,
    status_group:
      contentType === "all" && commonStatus !== "all" ? commonStatus : undefined,
    access_type:
      contentType === "all" && commonAccess !== "all" ? commonAccess : undefined,
    reception:
      contentType === "all" && commonReception !== "all"
        ? commonReception
        : undefined,
  };

  const selectedFilterChips = [
    contentType !== "all"
      ? {
          key: "type",
          label: selectedContentType.label,
          href: buildSearchHref({
            ...hrefBase,
            type: undefined,
            idea_stage: undefined,
            idea_preview: undefined,
            idea_testable: undefined,
            idea_collaboration: undefined,
            idea_risk: undefined,
            reward_type: undefined,
            campaign_status: undefined,
            campaign_funding: undefined,
            campaign_delivery: undefined,
            campaign_trust: undefined,
            delayed: undefined,
            status_group: undefined,
            access_type: undefined,
            reception: undefined,
          }),
        }
      : null,
    category !== "all"
      ? {
          key: "category",
          label:
            categories.find((item) => item.key === category)?.label ??
            "دسته‌بندی",
          href: buildSearchHref({ ...hrefBase, category: undefined }),
        }
      : null,
    sort !== "relevant"
      ? {
          key: "sort",
          label: selectedSort,
          href: buildSearchHref({ ...hrefBase, sort: undefined }),
        }
      : null,
    contentType === "all" && commonStatus !== "all"
      ? {
          key: "status_group",
          label: getFilterLabel(commonStatusItems, commonStatus, "وضعیت"),
          href: buildSearchHref({ ...hrefBase, status_group: undefined }),
        }
      : null,
    contentType === "all" && commonAccess !== "all"
      ? {
          key: "access_type",
          label: getFilterLabel(commonAccessItems, commonAccess, "دسترسی"),
          href: buildSearchHref({ ...hrefBase, access_type: undefined }),
        }
      : null,
    contentType === "all" && commonReception !== "all"
      ? {
          key: "reception",
          label: getFilterLabel(commonReceptionItems, commonReception, "استقبال"),
          href: buildSearchHref({ ...hrefBase, reception: undefined }),
        }
      : null,
    contentType === "products" && onlyIranian
      ? {
          key: "iranian",
          label: "ایرانی",
          href: buildSearchHref({ ...hrefBase, iranian: undefined }),
        }
      : null,
    contentType === "products" && onlyFree
      ? {
          key: "free",
          label: "رایگان",
          href: buildSearchHref({ ...hrefBase, free: undefined }),
        }
      : null,
    contentType === "products" && onlyTrial
      ? {
          key: "trial",
          label: "آزمایشی",
          href: buildSearchHref({ ...hrefBase, trial: undefined }),
        }
      : null,
    contentType === "ideas" && ideaStage !== "all"
      ? {
          key: "idea_stage",
          label:
            ideaStageItems.find((item) => item.key === ideaStage)?.label ??
            "مرحله نیاز",
          href: buildSearchHref({ ...hrefBase, idea_stage: undefined }),
        }
      : null,
    contentType === "ideas" && ideaPreview !== "all"
      ? {
          key: "idea_preview",
          label: getFilterLabel(ideaPreviewItems, ideaPreview, "پیش‌نمایش"),
          href: buildSearchHref({ ...hrefBase, idea_preview: undefined }),
        }
      : null,
    contentType === "ideas" && ideaTestable !== "all"
      ? {
          key: "idea_testable",
          label: getFilterLabel(ideaTestableItems, ideaTestable, "قابل تست"),
          href: buildSearchHref({ ...hrefBase, idea_testable: undefined }),
        }
      : null,
    contentType === "ideas" && ideaCollaboration !== "all"
      ? {
          key: "idea_collaboration",
          label: getFilterLabel(
            ideaCollaborationItems,
            ideaCollaboration,
            "همراهی",
          ),
          href: buildSearchHref({ ...hrefBase, idea_collaboration: undefined }),
        }
      : null,
    contentType === "ideas" && ideaRisk !== "all"
      ? {
          key: "idea_risk",
          label: getFilterLabel(ideaRiskItems, ideaRisk, "ریسک"),
          href: buildSearchHref({ ...hrefBase, idea_risk: undefined }),
        }
      : null,
    (contentType === "ideas" || contentType === "campaigns") &&
    rewardType !== "all"
      ? {
          key: "reward_type",
          label: getFilterLabel(rewardTypeItems, rewardType, "هدیه"),
          href: buildSearchHref({ ...hrefBase, reward_type: undefined }),
        }
      : null,
    contentType === "campaigns" && campaignStatus !== "all"
      ? {
          key: "campaign_status",
          label: getFilterLabel(
            campaignStatusItems,
            campaignStatus,
            "وضعیت دعوت",
          ),
          href: buildSearchHref({ ...hrefBase, campaign_status: undefined }),
        }
      : null,
    contentType === "campaigns" && campaignFunding !== "all"
      ? {
          key: "campaign_funding",
          label: getFilterLabel(
            campaignFundingItems,
            campaignFunding,
            "میزان همراهی",
          ),
          href: buildSearchHref({ ...hrefBase, campaign_funding: undefined }),
        }
      : null,
    contentType === "campaigns" && campaignDelivery !== "all"
      ? {
          key: "campaign_delivery",
          label: getFilterLabel(
            campaignDeliveryItems,
            campaignDelivery,
            "زمان تحویل",
          ),
          href: buildSearchHref({ ...hrefBase, campaign_delivery: undefined }),
        }
      : null,
    contentType === "campaigns" && campaignTrust !== "all"
      ? {
          key: "campaign_trust",
          label: getFilterLabel(campaignTrustItems, campaignTrust, "اعتماد"),
          href: buildSearchHref({ ...hrefBase, campaign_trust: undefined }),
        }
      : null,
    contentType === "campaigns" && campaignDelayed !== "all"
      ? {
          key: "delayed",
          label: getFilterLabel(campaignDelayItems, campaignDelayed, "تأخیر"),
          href: buildSearchHref({ ...hrefBase, delayed: undefined }),
        }
      : null,
  ].filter(Boolean) as { key: string; label: string; href: string }[];

  const advancedFiltersActiveCount = [
    contentType === "all" && commonStatus !== "all",
    contentType === "all" && commonAccess !== "all",
    contentType === "all" && commonReception !== "all",
    contentType === "products" && onlyIranian,
    contentType === "products" && onlyFree,
    contentType === "products" && onlyTrial,
    contentType === "ideas" && ideaStage !== "all",
    contentType === "ideas" && ideaPreview !== "all",
    contentType === "ideas" && ideaTestable !== "all",
    contentType === "ideas" && ideaCollaboration !== "all",
    contentType === "ideas" && ideaRisk !== "all",
    (contentType === "all" || contentType === "ideas" || contentType === "campaigns") &&
      rewardType !== "all",
    contentType === "campaigns" && campaignStatus !== "all",
    contentType === "campaigns" && campaignFunding !== "all",
    contentType === "campaigns" && campaignDelivery !== "all",
    contentType === "campaigns" && campaignTrust !== "all",
    contentType === "campaigns" && campaignDelayed !== "all",
  ].filter(Boolean).length;

  useEffect(() => {
    if (!showMobileFilters) return;

    const previousOverflow = document.body.style.overflow;
    const filterButton = mobileFilterButtonRef.current;
    document.body.style.overflow = "hidden";

    const focusFrame = window.requestAnimationFrame(() => {
      mobileFilterCloseButtonRef.current?.focus();
    });

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowMobileFilters(false);
      }
    };

    document.addEventListener("keydown", handleEscape);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleEscape);
      filterButton?.focus();
    };
  }, [showMobileFilters]);

  const toggleSaved = (id: string) => {
    setSavedItems((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleFilterNavigation = () => {
    requestScrollToProducts();
    setOpenAdvancedDropdown(null);
    setShowMobileFilters(false);
  };

  return (
    <div
      dir="rtl"
      className="ravaj-search-root min-h-screen overflow-x-hidden bg-[#fbf7ff] bg-[radial-gradient(circle_at_88%_0%,rgba(124,58,237,0.18),transparent_30%),radial-gradient(circle_at_12%_10%,rgba(251,191,36,0.16),transparent_24%),radial-gradient(circle_at_45%_55%,rgba(236,72,153,0.06),transparent_30%),linear-gradient(180deg,#ffffff_0%,#fbf7ff_34%,#f2f5ff_100%)] text-[#2b1b45]"
    >
      <style>{`
        @keyframes ravajCardReveal {
          from {
            opacity: 0;
            transform: translate3d(0, 18px, 0) scale(0.985);
            filter: blur(4px);
          }
          to {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            filter: blur(0);
          }
        }

        .ravaj-card-reveal {
          animation: ravajCardReveal 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
          will-change: transform, opacity, filter;
        }

        @keyframes ravajCardExit {
          from {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            filter: blur(0);
          }
          to {
            opacity: 0;
            transform: translate3d(0, 18px, 0) scale(0.985);
            filter: blur(4px);
          }
        }

        .ravaj-card-exit {
          animation: ravajCardExit 320ms cubic-bezier(0.16, 1, 0.3, 1) both;
          pointer-events: none;
          will-change: transform, opacity, filter;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-card-reveal,
          .ravaj-card-exit {
            animation: none;
          }

          .ravaj-search-root *,
          .ravaj-search-root *::before,
          .ravaj-search-root *::after {
            scroll-behavior: auto !important;
            transition-duration: 1ms !important;
            animation-duration: 1ms !important;
            animation-iteration-count: 1 !important;
          }
        }
      `}</style>
      <section className="relative w-full overflow-hidden px-3 pt-16 sm:px-5 sm:pt-20 lg:px-8 lg:pt-24">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(circle_at_82%_12%,rgba(124,58,237,0.16),transparent_28%),radial-gradient(circle_at_18%_8%,rgba(251,191,36,0.18),transparent_24%),linear-gradient(180deg,rgba(255,255,255,0.72),rgba(255,255,255,0))]" />

        <div
          dir="ltr"
          className="relative mx-auto grid max-w-[1500px] items-center gap-5 py-4 sm:gap-7 sm:py-6 lg:grid-cols-[390px_minmax(0,1fr)] lg:py-8 xl:grid-cols-[430px_minmax(0,1fr)]"
        >
          <div className="relative flex justify-center lg:justify-start">
            <SearchBannerGraphic src={bannerImageSrc} />
          </div>

          <div
            dir="rtl"
            className="relative mx-auto w-full max-w-4xl lg:mx-0 lg:pr-2"
          >
            <h1 className="text-center text-3xl font-black leading-tight tracking-[-0.04em] text-[#160b2d] sm:text-4xl md:text-5xl lg:text-6xl lg:text-right">
              به{" "}
              <span className="bg-gradient-to-l from-violet-700 via-fuchsia-600 to-violet-500 bg-clip-text text-transparent">
                دنبال
              </span>{" "}
              چه می‌گردی؟
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm font-bold leading-7 text-slate-500 sm:mt-4 sm:text-base sm:leading-8 lg:mx-0 lg:text-right">
              نام محصول، نیاز یا همراهی را بنویس؛
              رواج بهترین نتیجه‌ها را اول نشان می‌دهد.
            </p>

            <form
              action="/search"
              method="get"
              role="search"
              aria-label="جست‌وجوی رواج"
              onSubmit={handleFilterNavigation}
              className="mx-auto mt-5 flex max-w-3xl items-center gap-2 rounded-[1.35rem] border border-violet-100/80 bg-white/95 px-2.5 py-2.5 shadow-[0_20px_55px_rgba(109,40,217,0.10)] transition-all duration-300 focus-within:-translate-y-0.5 focus-within:border-violet-300 focus-within:shadow-[0_26px_70px_rgba(109,40,217,0.18)] sm:mt-7 sm:gap-3 sm:rounded-full sm:px-4 sm:py-3 lg:mx-0"
            >
              <button
                type="submit"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-orange-400 to-amber-500 text-white shadow-[0_14px_34px_rgba(245,158,11,0.35)] ring-1 ring-white/70 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:scale-[1.04] hover:from-amber-400 hover:via-orange-500 hover:to-yellow-400 hover:shadow-[0_18px_42px_rgba(249,115,22,0.42)] active:scale-95 sm:h-11 sm:w-11"
                aria-label="جستجو"
              >
                <Search className="h-5 w-5" />
              </button>
              <label htmlFor={searchInputId} className="sr-only">جست‌وجو در رواج</label>
              <input
                id={searchInputId}
                name="q"
                autoComplete="off"
                maxLength={MAX_PUBLIC_SEARCH_QUERY_LENGTH}
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="محصول، نیاز، همراهی یا سازنده را جست‌وجو کن..."
                className="min-w-0 flex-1 bg-transparent py-2 text-right text-[12px] font-black leading-6 text-[#2b1b45] outline-none placeholder:text-[12px] placeholder:font-bold placeholder:text-slate-400 min-[420px]:text-[13px] min-[420px]:placeholder:text-[13px] sm:text-base sm:placeholder:text-base"
              />
              {contentType !== "all" ? (
                <input type="hidden" name="type" value={contentType} />
              ) : null}
              {category !== "all" ? (
                <input type="hidden" name="category" value={category} />
              ) : null}
              {sort !== "relevant" ? (
                <input type="hidden" name="sort" value={sort} />
              ) : null}
              {view !== "grid" ? (
                <input type="hidden" name="view" value={view} />
              ) : null}
              {contentType === "products" && onlyIranian ? (
                <input type="hidden" name="iranian" value="1" />
              ) : null}
              {contentType === "products" && onlyFree ? (
                <input type="hidden" name="free" value="1" />
              ) : null}
              {contentType === "products" && onlyTrial ? (
                <input type="hidden" name="trial" value="1" />
              ) : null}
              {contentType === "ideas" && ideaStage !== "all" ? (
                <input type="hidden" name="idea_stage" value={ideaStage} />
              ) : null}
              {contentType === "ideas" && ideaPreview !== "all" ? (
                <input type="hidden" name="idea_preview" value={ideaPreview} />
              ) : null}
              {contentType === "ideas" && ideaTestable !== "all" ? (
                <input
                  type="hidden"
                  name="idea_testable"
                  value={ideaTestable}
                />
              ) : null}
              {contentType === "ideas" && ideaCollaboration !== "all" ? (
                <input
                  type="hidden"
                  name="idea_collaboration"
                  value={ideaCollaboration}
                />
              ) : null}
              {contentType === "ideas" && ideaRisk !== "all" ? (
                <input type="hidden" name="idea_risk" value={ideaRisk} />
              ) : null}
              {(contentType === "all" || contentType === "ideas" || contentType === "campaigns") &&
              rewardType !== "all" ? (
                <input type="hidden" name="reward_type" value={rewardType} />
              ) : null}
              {contentType === "campaigns" && campaignStatus !== "all" ? (
                <input
                  type="hidden"
                  name="campaign_status"
                  value={campaignStatus}
                />
              ) : null}
              {contentType === "campaigns" && campaignFunding !== "all" ? (
                <input
                  type="hidden"
                  name="campaign_funding"
                  value={campaignFunding}
                />
              ) : null}
              {contentType === "campaigns" && campaignDelivery !== "all" ? (
                <input
                  type="hidden"
                  name="campaign_delivery"
                  value={campaignDelivery}
                />
              ) : null}
              {contentType === "campaigns" && campaignTrust !== "all" ? (
                <input
                  type="hidden"
                  name="campaign_trust"
                  value={campaignTrust}
                />
              ) : null}
              {contentType === "campaigns" && campaignDelayed !== "all" ? (
                <input type="hidden" name="delayed" value={campaignDelayed} />
              ) : null}
              {contentType === "all" && commonStatus !== "all" ? (
                <input type="hidden" name="status_group" value={commonStatus} />
              ) : null}
              {contentType === "all" && commonAccess !== "all" ? (
                <input type="hidden" name="access_type" value={commonAccess} />
              ) : null}
              {contentType === "all" && commonReception !== "all" ? (
                <input type="hidden" name="reception" value={commonReception} />
              ) : null}
              <button
                type="button"
                onClick={() => setSearchText("")}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#6d5a83] transition-all duration-200 hover:bg-amber-50 hover:text-orange-500 hover:shadow-[inset_5px_5px_10px_rgba(245,158,11,0.12),inset_-5px_-5px_10px_rgba(255,255,255,0.9)] active:scale-95 sm:h-10 sm:w-10"
                aria-label="پاک کردن متن جستجو"
              >
                <X className="h-5 w-5" />
              </button>
              {liveSearchStatus === "loading" ? (
                <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-violet-600" aria-label="در حال جست‌وجو" />
              ) : null}
            </form>
            <p
              aria-live="polite"
              className={`mt-2 min-h-5 text-center text-xs font-bold lg:text-right ${liveSearchStatus === "error" ? "text-rose-600" : "text-slate-400"}`}
            >
              {liveSearchStatus === "loading"
                ? "در حال پیدا کردن نتیجه‌های دقیق‌تر…"
                : liveSearchStatus === "error"
                  ? "جست‌وجوی زنده موقتاً در دسترس نیست؛ دکمه جست‌وجو را بزن."
                  : ""}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2.5 sm:mt-6 sm:gap-3 lg:justify-start">
              {contentTypes.map((item) => (
                <ContentTypePill
                  key={item.key}
                  item={item}
                  active={contentType === item.key}
                  count={contentTypeCounts[item.key]}
                  href={buildSearchHref({
                    q: q || undefined,
                    type: item.key === "all" ? undefined : item.key,
                    category: category === "all" ? undefined : category,
                    sort: sort === "relevant" ? undefined : sort,
                    view: view === "grid" ? undefined : view,
                  })}
                  onNavigate={handleFilterNavigation}
                />
              ))}
            </div>

            <p aria-live="polite" className="mt-5 text-center text-sm font-black text-slate-700 sm:mt-7 sm:text-lg lg:text-right">
              {q ? (
                <>
                  <span className="text-violet-700">
                    {numberFa.format(resultCount)}
                  </span>{" "}
                  {selectedContentType.label} نزدیک به «{" "}
                  <span className="text-violet-700">{q}</span> » پیدا شد
                </>
              ) : (
                <>
                  <span className="text-violet-700">{numberFa.format(resultCount)}</span>{" "}
                  {selectedContentType.label} برای مرور آماده است؛ یک عبارت بنویس تا نتیجه‌ها دقیق‌تر شوند.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="mx-auto mt-5 flex max-w-[1500px] items-center gap-2 overflow-x-auto rounded-[1.15rem] border border-white/90 bg-white/82 px-3 py-2.5 shadow-[0_24px_70px_-42px_rgba(109,40,217,0.24)] backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-6 sm:flex-wrap sm:gap-3 sm:rounded-[1.35rem] sm:px-4 sm:py-3">
          <div className="flex shrink-0 items-center gap-2 border-l border-slate-200/70 pl-5 text-xs font-black sm:pl-6 sm:text-sm text-[#160b2d]">
            <TrendingUp className="h-5 w-5 text-orange-500" />
            جست‌وجوهای پرطرفدار:
          </div>
          {activeQuickSearches.map((item) => (
            <Link
              key={item}
              href={buildSearchHref({ q: item })}
              scroll={false}
              onClick={handleFilterNavigation}
              className="shrink-0 cursor-pointer rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-[11px] font-black sm:px-4 sm:py-2 sm:text-xs text-slate-500 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95),0_12px_26px_rgba(109,40,217,0.10)] active:scale-[0.98]"
            >
              {item}
            </Link>
          ))}
        </div>

        <div className="mx-auto mt-3 max-w-[1500px] lg:hidden">
          <button
            ref={mobileFilterButtonRef}
            type="button"
            onClick={() => setShowMobileFilters(true)}
            className="flex w-full cursor-pointer items-center justify-between rounded-[1.1rem] border border-violet-100 bg-white/92 px-4 py-3 text-sm font-black text-[#160b2d] shadow-[0_14px_40px_-30px_rgba(109,40,217,0.24)] transition-all duration-300 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:scale-[0.98]"
            aria-expanded={showMobileFilters}
            aria-controls={mobileFilterPanelId}
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-5 w-5 text-violet-700" />
              فیلترها
            </span>
            <span className="flex items-center gap-2 text-xs text-slate-400">
              {selectedFilterChips.length > 0 ? (
                <span>{`${numberFa.format(selectedFilterChips.length)} فعال`}</span>
              ) : null}
              <ChevronDown className="h-4 w-4" />
            </span>
          </button>
        </div>
      </section>

      {q.length >= 2 && (makersLoading || makerResults.length > 0) ? (
        <section className="mx-auto mt-1 max-w-[1500px] px-3 sm:px-5 lg:px-8" aria-labelledby="maker-search-title">
          <div className="rounded-[1.5rem] border border-violet-100 bg-white/90 p-4 shadow-[0_18px_55px_-38px_rgba(109,40,217,.45)] backdrop-blur sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 id="maker-search-title" className="text-sm font-black text-[#160b2d] sm:text-base">سازندگان و کسب‌وکارها</h2>
                <p className="mt-1 text-[11px] font-bold text-slate-400">پروفایل شخصی، استارتاپ، شرکت، برند و تیم‌های فعال در رواج</p>
              </div>
              {makersLoading ? <LoaderCircle className="h-4 w-4 animate-spin text-violet-600" aria-label="در حال جست‌وجوی سازندگان" /> : null}
            </div>
            {makerResults.length ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {makerResults.map((maker) => {
                  const kind = maker.type === "organization" ? makerTypeLabel[maker.organizationType ?? "other"] ?? "کسب‌وکار" : "سازنده مستقل";
                  return (
                    <Link key={maker.id} href={`/makers/${maker.slug}`} className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-right no-underline transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md">
                      <IdentityAvatar
                        avatar={maker.avatar}
                        name={maker.displayName}
                        plusBadge={maker.plusBadge}
                        className="h-12 w-12"
                        avatarClassName="rounded-2xl bg-violet-50 text-sm font-black text-violet-700"
                        imgClassName="h-full w-full object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <strong className="truncate text-xs font-black text-slate-900 sm:text-sm">{maker.displayName}</strong>
                          {maker.verified ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="تأییدشده" /> : null}
                        </span>
                        <span className="mt-1 block truncate text-[10px] font-bold text-violet-700">{kind}{maker.industry ? ` · ${maker.industry}` : ""}</span>
                        <span className="mt-1 block text-[10px] font-bold text-slate-400">{numberFa.format(maker.counts.products)} محصول · {numberFa.format(maker.counts.campaigns)} همراهی · {numberFa.format(maker.counts.needs)} نیاز</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <section
        id="products"
        ref={productsSectionRef}
        className="scroll-mt-24 mx-auto grid max-w-[1500px] gap-5 px-3 py-5 sm:scroll-mt-28 sm:px-5 sm:py-7 lg:scroll-mt-32 lg:gap-7 lg:px-8 lg:grid-cols-[minmax(0,1fr)_320px]"
        dir="ltr"
      >
        <div
          ref={resultsPanelRef}
          dir="rtl"
          className="order-2 min-w-0 lg:order-1"
        >
          <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
            <div className="relative z-10 w-[min(58vw,184px)] sm:w-48 lg:w-56">
              <MiniDropdown
                id="toolbar-sort"
                label="مرتب‌سازی"
                triggerText={selectedSort}
                compact
                floating
                open={openAdvancedDropdown === "toolbar-sort"}
                onOpenChange={setOpenAdvancedDropdown}
                onNavigate={handleFilterNavigation}
                options={sortItems.map((item) => ({
                  label: item.label,
                  href: buildSearchHref({
                    ...hrefBase,
                    sort: item.key === "relevant" ? undefined : item.key,
                  }),
                  active: sort === item.key,
                }))}
              />
            </div>

            <div className="flex shrink-0 items-center justify-end gap-1.5 sm:w-auto sm:justify-start sm:gap-3">
              <span className="hidden text-sm font-black text-slate-500 sm:inline">نمایش:</span>
              <Link
                href={buildSearchHref({ ...hrefBase, view: "list" })}
                scroll={false}
                onClick={handleFilterNavigation}
                className={`cursor-pointer rounded-[1rem] border p-2 transition-all duration-200 sm:rounded-2xl sm:p-3 ${view === "list" ? "border-violet-200 bg-violet-50 text-violet-700" : "border-white bg-white text-slate-400 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-sm"}`}
              >
                <List className="h-5 w-5" />
              </Link>
              <Link
                href={buildSearchHref({ ...hrefBase, view: "grid" })}
                scroll={false}
                onClick={handleFilterNavigation}
                className={`cursor-pointer rounded-[1rem] border p-2 transition-all duration-200 sm:rounded-2xl sm:p-3 ${view === "grid" ? "border-violet-200 bg-violet-50 text-violet-700" : "border-white bg-white text-slate-400 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-sm"}`}
              >
                <LayoutGrid className="h-5 w-5" />
              </Link>
            </div>
          </div>

          {bestMatch ? (
            <FeaturedResultCard
              item={bestMatch}
              saved={savedItems.has(bestMatch.id)}
              onSave={() => toggleSaved(bestMatch.id)}
              query={q}
            />
          ) : null}

          <div
            className={`mt-4 grid gap-4 sm:mt-5 sm:gap-5 ${view === "list" ? "grid-cols-1" : "sm:grid-cols-2 xl:grid-cols-3"}`}
          >
            {visibleItems.map((item, index) => {
              const shouldRevealCard = index >= revealFromIndex;
              const shouldExitCard = exitingItemIds.has(item.id);

              return (
                <div
                  key={item.id}
                  ref={(node) => {
                    cardRefs.current[item.id] = node;
                  }}
                  className={`h-full ${shouldRevealCard ? "ravaj-card-reveal" : ""} ${shouldExitCard ? "ravaj-card-exit" : ""}`}
                  style={
                    shouldRevealCard
                      ? { animationDelay: `${Math.min(index - revealFromIndex, 5) * 45}ms` }
                      : undefined
                  }
                >
                  <ProductCard
                    item={item}
                    listView={view === "list"}
                    saved={savedItems.has(item.id)}
                    onSave={() => toggleSaved(item.id)}
                    query={q}
                  />
                </div>
              );
            })}
          </div>

          {!bestMatch ? (
            <div className="rounded-[1.5rem] border border-white/90 bg-white px-5 py-12 sm:rounded-[2rem] sm:px-6 sm:py-16 text-center shadow-sm">
              <Search className="mx-auto mb-5 h-12 w-12 text-violet-700" />
              <h2 className="text-xl font-black sm:text-2xl">
                نتیجه‌ای پیدا نشد
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-500">
                عبارت کوتاه‌تر یا فیلتر دیگری را امتحان کن.
              </p>
            </div>
          ) : null}

          {shouldShowResultsFooter ? (
            <div
              className={`mx-auto mt-6 grid w-full gap-3 sm:mt-8 ${
                footerItemsCount > 1
                  ? "max-w-3xl grid-cols-1 sm:grid-cols-2"
                  : "max-w-md grid-cols-1"
              }`}
            >
              {!canLoadMore && bestMatch ? (
                <div className="flex min-h-[54px] items-center justify-center rounded-2xl border border-white/90 bg-white/70 px-5 py-3.5 text-center text-sm font-black text-slate-400 shadow-[0_10px_28px_rgba(15,23,42,0.055)] backdrop-blur sm:min-h-[60px] sm:py-4">
                  همه نتایج قابل نمایش دیده شد
                </div>
              ) : null}

              {canShowLess ? (
                <button
                  type="button"
                  onClick={handleShowLessResults}
                  disabled={isShrinkingResults}
                  className="group/load-less flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-5 py-3.5 text-sm font-black text-slate-500 shadow-[0_10px_28px_rgba(15,23,42,0.055)] transition-all duration-300 hover:-translate-y-1 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-500 hover:shadow-[0_16px_36px_rgba(249,115,22,0.13)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 sm:min-h-[60px] sm:py-4"
                >
                  مشاهده کمتر
                  <ChevronDown className="h-4 w-4 rotate-180 transform-gpu transition-all duration-300 ease-out group-hover/load-less:scale-125 group-hover/load-less:drop-shadow-[0_7px_12px_rgba(249,115,22,0.35)]" />
                </button>
              ) : null}

              {canLoadMore ? (
                <button
                  type="button"
                  onClick={handleLoadMoreResults}
                  disabled={isShrinkingResults || loadingMoreServer}
                  aria-busy={loadingMoreServer}
                  className="group/load-more flex min-h-[54px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-5 py-3.5 text-sm font-black text-slate-600 shadow-[0_10px_28px_rgba(15,23,42,0.055)] transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_36px_rgba(109,40,217,0.14)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 sm:min-h-[60px] sm:py-4"
                >
                  مشاهده نتایج بیشتر
                  <ChevronDown className="h-4 w-4 transform-gpu transition-all duration-300 ease-out group-hover/load-more:scale-125 group-hover/load-more:drop-shadow-[0_7px_12px_rgba(109,40,217,0.35)]" />
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <aside
          dir="rtl"
          id={mobileFilterPanelId}
          role="dialog"
          aria-modal="true"
          aria-label="فیلترهای جست‌وجو"
          onClick={() => setShowMobileFilters(false)}
          className={`${showMobileFilters ? "fixed flex" : "hidden"} inset-0 z-[1000] items-center justify-center overflow-hidden bg-[#160b2d]/35 p-3 backdrop-blur-[3px] sm:p-5 lg:hidden`}
        >
          <section
            onClick={(event) => event.stopPropagation()}
            className="relative mx-auto w-[min(94vw,700px)] max-h-[88svh] overflow-y-auto overscroll-contain rounded-[1.35rem] border border-white/90 bg-white/96 p-3 shadow-[0_24px_80px_-28px_rgba(39,18,70,0.42)] backdrop-blur-xl [scrollbar-width:thin] sm:rounded-[1.6rem] sm:p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-700">
                  <SlidersHorizontal className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-[#160b2d]">فیلترها</h2>
                  <p className="mt-1 hidden text-[11px] font-bold leading-5 text-slate-400 lg:block">
                    فیلترهای اصلی همین‌جا هستند؛ گزینه‌های جزئی داخل فیلترهای
                    بیشتر قرار دارند.
                  </p>
                </div>
              </div>
              <button
                ref={mobileFilterCloseButtonRef}
                type="button"
                onClick={() => setShowMobileFilters(false)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-100 bg-white text-slate-400 shadow-sm transition-all duration-200 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-500 active:scale-95"
                aria-label="بستن فیلترها"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedFilterChips.length > 0 ? (
              <div className="mb-3 rounded-[1rem] border border-violet-100 bg-violet-50/70 p-2 shadow-[inset_5px_5px_12px_rgba(109,40,217,0.06),inset_-5px_-5px_12px_rgba(255,255,255,0.9)] sm:rounded-[1.1rem]">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-black text-slate-500">
                    فیلترهای فعال
                  </span>
                  <Link
                    href={buildSearchHref({
                      q: q || undefined,
                      view: view === "grid" ? undefined : view,
                    })}
                    scroll={false}
                    onClick={handleFilterNavigation}
                    className="cursor-pointer text-[11px] font-black text-orange-500 transition hover:text-orange-600"
                  >
                    حذف همه
                  </Link>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedFilterChips.map((chip) => (
                    <Link
                      key={chip.key}
                      href={chip.href}
                      scroll={false}
                      onClick={handleFilterNavigation}
                      className="group/chip inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded-full border border-white/80 bg-white px-2 py-1 text-[10px] font-black text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:text-orange-500 hover:shadow-[0_14px_30px_rgba(249,115,22,0.13)] active:scale-[0.97] sm:min-h-7 sm:px-2.5 sm:text-[11px]"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3.5 w-3.5 transition-transform duration-200 group-hover/chip:rotate-90" />
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="relative z-[90]">
              <h3 className="mb-2 text-xs font-black text-[#160b2d]">
                نوع محتوا
              </h3>
              <div className="grid grid-cols-3 gap-1.5 lg:gap-2">
                {contentTypes.map((item) => {
                  const Icon = item.icon;
                  const active = contentType === item.key;
                  return (
                    <Link
                      key={item.key}
                      href={buildSearchHref({
                        q: q || undefined,
                        type: item.key === "all" ? undefined : item.key,
                        category: category === "all" ? undefined : category,
                        sort: sort === "relevant" ? undefined : sort,
                        view: view === "grid" ? undefined : view,
                      })}
                      scroll={false}
                      onClick={handleFilterNavigation}
                      className={`group/filter flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-2 py-1.5 text-[10.5px] font-black transition-all duration-300 ease-out active:scale-[0.98] sm:min-h-[42px] lg:min-h-[58px] lg:flex-col lg:gap-1 lg:rounded-[0.95rem] lg:px-1.5 lg:py-2 ${active ? "border-violet-200 bg-violet-50 text-violet-700 shadow-[inset_5px_5px_10px_rgba(109,40,217,0.08),inset_-5px_-5px_10px_rgba(255,255,255,0.95)] lg:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95)]" : "border-slate-100 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_5px_5px_10px_rgba(109,40,217,0.08),inset_-5px_-5px_10px_rgba(255,255,255,0.95)] lg:hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95)]"}`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110 lg:h-4 lg:w-4" />
                      <span className="truncate lg:overflow-visible">
                        {item.label}
                      </span>
                      <span className="hidden text-[10px] font-black text-slate-400 lg:inline">
                        {numberFa.format(contentTypeCounts[item.key])}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="mt-3">
                <h3 className="mb-2 text-xs font-black text-[#160b2d]">
                  دسته‌بندی محتوا
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((item) => {
                    const active = category === item.key;
                    return (
                      <Link
                        key={item.key}
                        href={buildSearchHref({
                          ...hrefBase,
                          category: item.key === "all" ? undefined : item.key,
                        })}
                        scroll={false}
                        onClick={handleFilterNavigation}
                        className={`inline-flex min-h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-black transition-all duration-300 ease-out active:scale-[0.98] sm:min-h-8 sm:text-[11px] lg:min-h-8 lg:px-3 lg:py-1.5 ${active ? "border-violet-200 bg-violet-50 text-violet-700 shadow-[inset_5px_5px_10px_rgba(109,40,217,0.08),inset_-5px_-5px_10px_rgba(255,255,255,0.95)]" : "border-slate-100 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_5px_5px_10px_rgba(109,40,217,0.08),inset_-5px_-5px_10px_rgba(255,255,255,0.95)]"}`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>

            <div className="hidden">
              <h3 className="mb-2 text-xs font-black text-[#160b2d]">
                مرتب‌سازی
              </h3>
              <MiniDropdown
                id="sidebar-sort"
                label="مرتب‌سازی"
                triggerText={selectedSort}
                compact
                open={openAdvancedDropdown === "sidebar-sort"}
                onOpenChange={setOpenAdvancedDropdown}
                onNavigate={handleFilterNavigation}
                options={sortItems.map((item) => ({
                  label: item.label,
                  href: buildSearchHref({
                    ...hrefBase,
                    sort: item.key === "relevant" ? undefined : item.key,
                  }),
                  active: sort === item.key,
                }))}
              />
            </div>

            <div className="relative z-[100] mt-3">
              <button
                type="button"
                onClick={() => setMoreFiltersOpen((current) => !current)}
                className="flex w-full cursor-pointer items-center justify-between rounded-[0.9rem] border border-violet-100 bg-gradient-to-l from-violet-50 to-white px-3 py-2 text-[11px] font-black text-violet-700 shadow-[0_6px_16px_rgba(109,40,217,0.035)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_8px_20px_rgba(109,40,217,0.06)] lg:shadow-[0_12px_28px_rgba(109,40,217,0.06)] lg:hover:shadow-[0_16px_34px_rgba(109,40,217,0.10)] active:scale-[0.98] sm:text-xs"
                aria-expanded={moreFiltersOpen}
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4" />
                  فیلترهای بیشتر
                </span>
                <span className="flex items-center gap-2 text-[11px] text-slate-400">
                  {advancedFiltersActiveCount > 0
                    ? `${numberFa.format(advancedFiltersActiveCount)} فعال`
                    : "اختیاری"}
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-300 ${moreFiltersOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>

              {moreFiltersOpen ? (
                <div className="mt-2 rounded-[1rem] border border-violet-100 bg-white/95 p-2 shadow-[0_8px_22px_rgba(55,27,92,0.04)] lg:shadow-[0_18px_42px_rgba(55,27,92,0.08)]">
                  {contentType === "all" ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MiniDropdown
                        id="all-status-more"
                        label="وضعیت"
                        open={openAdvancedDropdown === "all-status-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={commonStatusItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            status_group:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: commonStatus === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="all-access-more"
                        label="دسترسی"
                        open={openAdvancedDropdown === "all-access-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={commonAccessItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            access_type:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: commonAccess === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="all-reception-more"
                        label="استقبال"
                        open={openAdvancedDropdown === "all-reception-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={commonReceptionItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            reception: item.key === "all" ? undefined : item.key,
                          }),
                          active: commonReception === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="all-reward-more"
                        label="هدیه"
                        open={openAdvancedDropdown === "all-reward-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={rewardTypeItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            reward_type:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: rewardType === item.key,
                        }))}
                      />
                    </div>
                  ) : null}

                  {contentType === "products" ? (
                    <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 lg:grid-cols-1">
                      <AdvancedToggle
                        label="ایرانی"
                        active={onlyIranian}
                        href={buildSearchHref({
                          ...hrefBase,
                          iranian: onlyIranian ? undefined : "1",
                        })}
                        onNavigate={handleFilterNavigation}
                      />
                      <AdvancedToggle
                        label="رایگان"
                        active={onlyFree}
                        href={buildSearchHref({
                          ...hrefBase,
                          free: onlyFree ? undefined : "1",
                        })}
                        onNavigate={handleFilterNavigation}
                      />
                      <AdvancedToggle
                        label="آزمایشی"
                        active={onlyTrial}
                        href={buildSearchHref({
                          ...hrefBase,
                          trial: onlyTrial ? undefined : "1",
                        })}
                        onNavigate={handleFilterNavigation}
                      />
                    </div>
                  ) : null}

                  {contentType === "ideas" ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MiniDropdown
                        id="idea-stage-more"
                        label="مرحله"
                        open={openAdvancedDropdown === "idea-stage-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={ideaStageItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            idea_stage:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: ideaStage === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="idea-preview-more"
                        label="پیش‌نمایش"
                        open={openAdvancedDropdown === "idea-preview-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={ideaPreviewItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            idea_preview:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: ideaPreview === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="idea-testable-more"
                        label="تست"
                        open={openAdvancedDropdown === "idea-testable-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={ideaTestableItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            idea_testable:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: ideaTestable === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="idea-collaboration-more"
                        label="همراهی"
                        open={openAdvancedDropdown === "idea-collaboration-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={ideaCollaborationItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            idea_collaboration:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: ideaCollaboration === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="idea-risk-more"
                        label="ریسک"
                        open={openAdvancedDropdown === "idea-risk-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={ideaRiskItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            idea_risk:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: ideaRisk === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="idea-reward-more"
                        label="هدیه"
                        open={openAdvancedDropdown === "idea-reward-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={rewardTypeItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            reward_type:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: rewardType === item.key,
                        }))}
                      />
                    </div>
                  ) : null}

                  {contentType === "campaigns" ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <MiniDropdown
                        id="campaign-status-more"
                        label="وضعیت"
                        open={openAdvancedDropdown === "campaign-status-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={campaignStatusItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            campaign_status:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: campaignStatus === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="campaign-funding-more"
                        label="همراهی"
                        open={openAdvancedDropdown === "campaign-funding-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={campaignFundingItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            campaign_funding:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: campaignFunding === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="campaign-reward-more"
                        label="هدیه"
                        open={openAdvancedDropdown === "campaign-reward-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={rewardTypeItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            reward_type:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: rewardType === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="campaign-delivery-more"
                        label="تحویل"
                        open={openAdvancedDropdown === "campaign-delivery-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={campaignDeliveryItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            campaign_delivery:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: campaignDelivery === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="campaign-trust-more"
                        label="اعتماد"
                        open={openAdvancedDropdown === "campaign-trust-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={campaignTrustItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            campaign_trust:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: campaignTrust === item.key,
                        }))}
                      />
                      <MiniDropdown
                        id="campaign-delay-more"
                        label="تأخیر"
                        open={openAdvancedDropdown === "campaign-delay-more"}
                        onOpenChange={setOpenAdvancedDropdown}
                        onNavigate={handleFilterNavigation}
                        options={campaignDelayItems.map((item) => ({
                          label: item.label,
                          href: buildSearchHref({
                            ...hrefBase,
                            delayed:
                              item.key === "all" ? undefined : item.key,
                          }),
                          active: campaignDelayed === item.key,
                        }))}
                      />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>

          <SidebarFilter
            title="جست‌وجوهای پیشنهادی"
            className="z-0 hidden lg:block"
          >
            <div className="flex flex-wrap gap-1.5 lg:block lg:space-y-1.5">
              {activeSidebarPopular.map((item) => (
                <Link
                  key={item}
                  href={buildSearchHref({ q: item })}
                  scroll={false}
                  onClick={handleFilterNavigation}
                  className="group/filter inline-flex min-h-8 flex-1 cursor-pointer items-center justify-between gap-2 rounded-full border border-slate-100 bg-white px-2.5 py-1 text-[11px] font-black text-slate-500 transition-all duration-300 ease-out hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95)] active:scale-[0.98] lg:flex lg:rounded-[0.8rem]"
                >
                  {item}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-orange-500">
                    <Search className="h-3.5 w-3.5 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                  </span>
                </Link>
              ))}
            </div>
          </SidebarFilter>
        </aside>

        <aside
          dir="rtl"
          className="hidden space-y-4 lg:order-2 lg:sticky lg:top-5 lg:block lg:self-start"
        >
          <section className="relative overflow-visible rounded-[1.6rem] border border-white/90 bg-white/95 p-4 shadow-[0_24px_65px_rgba(15,23,42,0.06)] backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-black text-[#160b2d]">فیلترها</h2>
              <SlidersHorizontal className="h-5 w-5 text-violet-700" />
            </div>

            {selectedFilterChips.length > 0 ? (
              <div className="mb-4 rounded-[1.25rem] border border-violet-100 bg-violet-50/70 p-2.5 shadow-[inset_5px_5px_12px_rgba(109,40,217,0.06),inset_-5px_-5px_12px_rgba(255,255,255,0.9)]">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-black text-slate-500">
                    فیلترهای انتخاب‌شده
                  </span>
                  <Link
                    href={buildSearchHref({
                      q: q || undefined,
                      view: view === "grid" ? undefined : view,
                    })}
                    scroll={false}
                    onClick={handleFilterNavigation}
                    className="cursor-pointer text-[11px] font-black text-orange-500 transition hover:text-orange-600"
                  >
                    حذف همه
                  </Link>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedFilterChips.map((chip) => (
                    <Link
                      key={chip.key}
                      href={chip.href}
                      scroll={false}
                      onClick={handleFilterNavigation}
                      className="group/chip inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/80 bg-white px-3 py-1.5 text-xs font-black text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-orange-200 hover:text-orange-500 hover:shadow-[0_14px_30px_rgba(249,115,22,0.13)] active:scale-[0.97]"
                    >
                      <span>{chip.label}</span>
                      <X className="h-3.5 w-3.5 transition-transform duration-200 group-hover/chip:rotate-90" />
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}

            <h3 className="mb-3 text-sm font-black">نوع محتوا</h3>
            <div className="space-y-2.5">
              {contentTypes.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.key}
                    href={buildSearchHref({
                      q: q || undefined,
                      type: item.key === "all" ? undefined : item.key,
                      category: category === "all" ? undefined : category,
                      sort: sort === "relevant" ? undefined : sort,
                      view: view === "grid" ? undefined : view,
                    })}
                    scroll={false}
                    onClick={handleFilterNavigation}
                    className="group/filter flex min-h-[42px] cursor-pointer items-center justify-between rounded-[1rem] px-3 py-2 text-[13px] font-black transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]"
                  >
                    <span
                      className={`flex items-center gap-3 ${contentType === item.key ? "text-violet-700" : "text-slate-500"}`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full border ${contentType === item.key ? "border-violet-700 bg-violet-700 ring-4 ring-violet-100" : "border-slate-300"}`}
                      />
                      {item.label}
                    </span>
                    <span className="flex items-center gap-2 text-slate-400">
                      {numberFa.format(contentTypeCounts[item.key])}
                      <Icon className="h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                    </span>
                  </Link>
                );
              })}
            </div>

            <>
                <h3 className="mb-3 mt-5 text-sm font-black">
                  دسته‌بندی محتوا
                </h3>
                <div className="space-y-2.5">
                  {categories.map((item) => {
                    const Icon = item.icon ?? Grid3X3;
                    return (
                      <Link
                        key={item.key}
                        href={buildSearchHref({
                          ...hrefBase,
                          category: item.key === "all" ? undefined : item.key,
                        })}
                        scroll={false}
                        onClick={handleFilterNavigation}
                        className="group/filter flex min-h-[42px] cursor-pointer items-center justify-between rounded-[1rem] px-3 py-2 text-[13px] font-black transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]"
                      >
                        <span
                          className={`flex items-center gap-3 ${category === item.key ? "text-violet-700" : "text-slate-500"}`}
                        >
                          <span
                            className={`h-5 w-5 rounded-full border ${category === item.key ? "border-violet-700 bg-violet-700 ring-4 ring-violet-100" : "border-slate-300"}`}
                          />
                          {item.label}
                        </span>
                        <Icon className="h-4 w-4 shrink-0 text-slate-400 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                      </Link>
                    );
                  })}
                </div>
              </>
          </section>

          <SidebarFilter title="مرتب‌سازی" className="z-20">
            <div className="space-y-2.5">
              {sortItems.map((item) => (
                <Link
                  key={item.key}
                  href={buildSearchHref({
                    ...hrefBase,
                    sort: item.key === "relevant" ? undefined : item.key,
                  })}
                  scroll={false}
                  onClick={handleFilterNavigation}
                  className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-[1rem] px-3 py-2 text-[13px] font-black text-slate-500 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]"
                >
                  {item.label}
                  <span
                    className={`h-5 w-5 rounded-full border ${sort === item.key ? "border-violet-700 bg-violet-700 ring-4 ring-violet-100" : "border-slate-300"}`}
                  />
                </Link>
              ))}
            </div>
          </SidebarFilter>

          {contentType === "all" ? (
            <SidebarFilter title="فیلترهای همه نتایج" className="z-[120]">
              <div className="relative z-[130] grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <MiniDropdown
                  id="all-status"
                  label="وضعیت"
                  open={openAdvancedDropdown === "all-status"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={commonStatusItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      status_group: item.key === "all" ? undefined : item.key,
                    }),
                    active: commonStatus === item.key,
                  }))}
                />
                <MiniDropdown
                  id="all-access"
                  label="دسترسی"
                  open={openAdvancedDropdown === "all-access"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={commonAccessItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      access_type: item.key === "all" ? undefined : item.key,
                    }),
                    active: commonAccess === item.key,
                  }))}
                />
                <MiniDropdown
                  id="all-reception"
                  label="استقبال"
                  open={openAdvancedDropdown === "all-reception"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={commonReceptionItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      reception: item.key === "all" ? undefined : item.key,
                    }),
                    active: commonReception === item.key,
                  }))}
                />
                <MiniDropdown
                  id="all-reward"
                  label="هدیه"
                  open={openAdvancedDropdown === "all-reward"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={rewardTypeItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      reward_type: item.key === "all" ? undefined : item.key,
                    }),
                    active: rewardType === item.key,
                  }))}
                />
              </div>
            </SidebarFilter>
          ) : null}

          {contentType === "products" ? (
            <SidebarFilter title="فیلترهای محصول" className="z-[120]">
              <AdvancedToggle
                label="ایرانی"
                active={onlyIranian}
                href={buildSearchHref({
                  ...hrefBase,
                  iranian: onlyIranian ? undefined : "1",
                })}
                onNavigate={handleFilterNavigation}
              />
              <AdvancedToggle
                label="رایگان"
                active={onlyFree}
                href={buildSearchHref({
                  ...hrefBase,
                  free: onlyFree ? undefined : "1",
                })}
                onNavigate={handleFilterNavigation}
              />
              <AdvancedToggle
                label="آزمایشی"
                active={onlyTrial}
                href={buildSearchHref({
                  ...hrefBase,
                  trial: onlyTrial ? undefined : "1",
                })}
                onNavigate={handleFilterNavigation}
              />
              <div className="relative z-[130] mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <MiniDropdown
                  id="growth"
                  label="رشد"
                  open={openAdvancedDropdown === "growth"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={[
                    {
                      label: "همه",
                      href: buildSearchHref({ ...hrefBase, sort: undefined }),
                      active: sort === "relevant",
                    },
                    {
                      label: "پررشد",
                      href: buildSearchHref({ ...hrefBase, sort: "growth" }),
                      active: sort === "growth",
                    },
                    {
                      label: "محبوب",
                      href: buildSearchHref({ ...hrefBase, sort: "popular" }),
                      active: sort === "popular",
                    },
                  ]}
                />
                <MiniDropdown
                  id="product"
                  label="محصول"
                  open={openAdvancedDropdown === "product"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={[
                    {
                      label: "همه",
                      href: buildSearchHref({
                        ...hrefBase,
                        iranian: undefined,
                      }),
                      active: !onlyIranian,
                    },
                    {
                      label: "ایرانی",
                      href: buildSearchHref({ ...hrefBase, iranian: "1" }),
                      active: onlyIranian,
                    },
                  ]}
                />
              </div>
            </SidebarFilter>
          ) : null}

          {contentType === "ideas" ? (
            <SidebarFilter title="فیلترهای نیاز" className="z-[120]">
              <div className="relative z-[130] grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <MiniDropdown
                  id="idea-stage"
                  label="مرحله"
                  open={openAdvancedDropdown === "idea-stage"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={ideaStageItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      idea_stage: item.key === "all" ? undefined : item.key,
                    }),
                    active: ideaStage === item.key,
                  }))}
                />
                <MiniDropdown
                  id="idea-preview"
                  label="پیش‌نمایش"
                  open={openAdvancedDropdown === "idea-preview"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={ideaPreviewItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      idea_preview: item.key === "all" ? undefined : item.key,
                    }),
                    active: ideaPreview === item.key,
                  }))}
                />
                <MiniDropdown
                  id="idea-testable"
                  label="تست"
                  open={openAdvancedDropdown === "idea-testable"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={ideaTestableItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      idea_testable:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: ideaTestable === item.key,
                  }))}
                />
                <MiniDropdown
                  id="idea-collaboration"
                  label="همراهی"
                  open={openAdvancedDropdown === "idea-collaboration"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={ideaCollaborationItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      idea_collaboration:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: ideaCollaboration === item.key,
                  }))}
                />
                <MiniDropdown
                  id="idea-risk"
                  label="ریسک"
                  open={openAdvancedDropdown === "idea-risk"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={ideaRiskItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      idea_risk: item.key === "all" ? undefined : item.key,
                    }),
                    active: ideaRisk === item.key,
                  }))}
                />
                <MiniDropdown
                  id="idea-reward"
                  label="هدیه"
                  open={openAdvancedDropdown === "idea-reward"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={rewardTypeItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      reward_type: item.key === "all" ? undefined : item.key,
                    }),
                    active: rewardType === item.key,
                  }))}
                />
              </div>
            </SidebarFilter>
          ) : null}

          {contentType === "campaigns" ? (
            <SidebarFilter title="فیلترهای همراهی" className="z-[120]">
              <div className="relative z-[130] grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <MiniDropdown
                  id="campaign-status"
                  label="وضعیت"
                  open={openAdvancedDropdown === "campaign-status"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={campaignStatusItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      campaign_status:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: campaignStatus === item.key,
                  }))}
                />
                <MiniDropdown
                  id="campaign-funding"
                  label="همراهی"
                  open={openAdvancedDropdown === "campaign-funding"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={campaignFundingItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      campaign_funding:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: campaignFunding === item.key,
                  }))}
                />
                <MiniDropdown
                  id="campaign-reward"
                  label="هدیه"
                  open={openAdvancedDropdown === "campaign-reward"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={rewardTypeItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      reward_type: item.key === "all" ? undefined : item.key,
                    }),
                    active: rewardType === item.key,
                  }))}
                />
                <MiniDropdown
                  id="campaign-delivery"
                  label="تحویل"
                  open={openAdvancedDropdown === "campaign-delivery"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={campaignDeliveryItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      campaign_delivery:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: campaignDelivery === item.key,
                  }))}
                />
                <MiniDropdown
                  id="campaign-trust"
                  label="اعتماد"
                  open={openAdvancedDropdown === "campaign-trust"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={campaignTrustItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      campaign_trust:
                        item.key === "all" ? undefined : item.key,
                    }),
                    active: campaignTrust === item.key,
                  }))}
                />
                <MiniDropdown
                  id="campaign-delay"
                  label="تأخیر"
                  open={openAdvancedDropdown === "campaign-delay"}
                  onOpenChange={setOpenAdvancedDropdown}
                  onNavigate={handleFilterNavigation}
                  options={campaignDelayItems.map((item) => ({
                    label: item.label,
                    href: buildSearchHref({
                      ...hrefBase,
                      delayed: item.key === "all" ? undefined : item.key,
                    }),
                    active: campaignDelayed === item.key,
                  }))}
                />
              </div>
            </SidebarFilter>
          ) : null}

          <SidebarFilter title="جست‌وجوهای پرطرفدار" className="z-0">
            <div className="space-y-2.5">
              {activeSidebarPopular.map((item) => (
                <Link
                  key={item}
                  href={buildSearchHref({ q: item })}
                  scroll={false}
                  onClick={handleFilterNavigation}
                  className="group/filter flex min-h-[42px] cursor-pointer items-center justify-between rounded-[1rem] px-3 py-2 text-[13px] font-black text-slate-500 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]"
                >
                  {item}
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-orange-500">
                    <Search className="h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                  </span>
                </Link>
              ))}
            </div>
          </SidebarFilter>
        </aside>
      </section>
    </div>
  );
}
