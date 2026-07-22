import {
  BookOpenText,
  BriefcaseBusiness,
  Cpu,
  Globe2,
  Grid3X3,
  LayoutGrid,
  Package,
  Smartphone,
  Lightbulb,
  TrendingUp,
  Wrench,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SearchCategory, SearchSortKey } from "@/lib/search-types";
import { DISCOVERY_CATEGORIES } from "@/lib/search/category-taxonomy";
import type {
  BinaryFilterKey,
  CampaignDeliveryKey,
  CampaignFundingKey,
  CampaignStatusKey,
  CampaignTrustKey,
  CommonAccessKey,
  CommonReceptionKey,
  CommonStatusKey,
  ContentTypeItem,
  ContentTypeKey,
  IdeaCollaborationKey,
  IdeaPreviewKey,
  IdeaRiskKey,
  IdeaStageKey,
  RewardTypeKey,
} from "./types";

const categoryIcons = {
  apps: Smartphone,
  websites: Globe2,
  tools: Wrench,
  physical: Package,
  services: BriefcaseBusiness,
  hardware: Cpu,
  content: BookOpenText,
} satisfies Record<(typeof DISCOVERY_CATEGORIES)[number]["key"], LucideIcon>;

export const categories: SearchCategory[] = [
  { key: "all", label: "همه", icon: Grid3X3 },
  ...DISCOVERY_CATEGORIES.map((category) => ({
    key: category.key,
    label: category.label,
    icon: categoryIcons[category.key],
  })),
];

export const quickSearches = [
  "مدیریت کار تیمی",
  "ترکر وظایف",
  "کانبان",
  "اسپرینت",
  "همکاری آنلاین",
  "زمان‌بندی پروژه",
];

export const sidebarPopular = [
  "ابزار مدیریت کار تیمی",
  "نرم‌افزار برنامه‌ریزی پروژه",
  "ترکر وظایف تیمی",
  "کانت چارت آنلاین",
];

export const sortItems: { key: SearchSortKey; label: string }[] = [
  { key: "relevant", label: "مرتبط‌ترین" },
  { key: "newest", label: "جدیدترین" },
  { key: "views", label: "بیشترین بازدید" },
  { key: "growth", label: "بیشترین رشد" },
  { key: "popular", label: "محبوب‌ترین" },
];

export const contentTypes: ContentTypeItem[] = [
  {
    key: "all",
    label: "همه",
    singular: "نتیجه",
    icon: LayoutGrid,
    description: "محصول، ایده و دعوت‌های همراهی",
  },
  {
    key: "products",
    label: "محصولات",
    singular: "محصول",
    icon: Package,
    description: "محصول‌های آماده یا قابل خرید",
  },
  {
    key: "ideas",
    label: "ایده‌ها",
    singular: "ایده",
    icon: Lightbulb,
    description: "ایده، دمو، ماکاپ و آماده تست",
  },
  {
    key: "campaigns",
    label: "کمپین‌ها",
    singular: "کمپین",
    icon: TrendingUp,
    description: "دعوت به همراهی، پاداش و تحویل",
  },
];

export const ideaStageItems: { key: IdeaStageKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "raw", label: "ایده خام" },
  { key: "mockup", label: "ماکاپ" },
  { key: "prototype", label: "پروتوتایپ" },
  { key: "testable", label: "قابل تست" },
  { key: "launch", label: "نزدیک لانچ" },
];

export const ideaPreviewItems: { key: IdeaPreviewKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "demo", label: "دمو" },
  { key: "mockup", label: "ماکاپ" },
  { key: "prototype", label: "نمونه اولیه" },
];

export const ideaTestableItems: { key: BinaryFilterKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "yes", label: "قابل تست" },
  { key: "no", label: "فعلاً نه" },
];

export const ideaCollaborationItems: { key: IdeaCollaborationKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "open", label: "همراهی باز" },
  { key: "interest", label: "علاقه‌سنجی" },
];

export const ideaRiskItems: { key: IdeaRiskKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "time", label: "زمان" },
  { key: "technical", label: "فنی" },
  { key: "production", label: "تولید" },
  { key: "license", label: "مجوز" },
  { key: "delivery", label: "تحویل" },
];

export const rewardTypeItems: { key: RewardTypeKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "discount", label: "تخفیف" },
  { key: "credit", label: "اعتبار خرید" },
  { key: "early_access", label: "دسترسی زودتر" },
  { key: "free_usage", label: "استفاده رایگان" },
  { key: "special_version", label: "نسخه ویژه" },
];

export const campaignStatusItems: { key: CampaignStatusKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "active", label: "فعال" },
  { key: "successful", label: "موفق‌شده" },
  { key: "building", label: "در حال ساخت" },
  { key: "delayed", label: "دارای تأخیر" },
  { key: "delivered", label: "تحویل‌شده" },
  { key: "ended", label: "پایان‌یافته" },
];

export const campaignFundingItems: { key: CampaignFundingKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "new", label: "تازه شروع‌شده" },
  { key: "growing", label: "در حال رشد" },
  { key: "near_goal", label: "نزدیک هدف" },
  { key: "completed", label: "کامل‌شده" },
];

export const campaignDeliveryItems: { key: CampaignDeliveryKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "lt_1m", label: "کمتر از ۱ ماه" },
  { key: "1_3m", label: "۱ تا ۳ ماه" },
  { key: "gt_3m", label: "بیشتر از ۳ ماه" },
];

export const campaignTrustItems: { key: CampaignTrustKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "verified_creator", label: "سازنده احرازشده" },
  { key: "reviewed", label: "بررسی‌شده" },
  { key: "contracted", label: "قرارداددار" },
  { key: "staged_settlement", label: "تسویه مرحله‌ای" },
];

export const campaignDelayItems: { key: BinaryFilterKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "yes", label: "دارای تأخیر" },
  { key: "no", label: "بدون تأخیر" },
];

export const commonStatusItems: { key: CommonStatusKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "ready", label: "آماده استفاده" },
  { key: "testable", label: "قابل تست" },
  { key: "funding", label: "در حال همراهی" },
  { key: "building", label: "در حال ساخت" },
  { key: "delivered", label: "تحویل‌شده" },
];

export const commonAccessItems: { key: CommonAccessKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "free", label: "رایگان" },
  { key: "trial", label: "آزمایشی" },
  { key: "demo", label: "دمو دارد" },
  { key: "iranian", label: "ایرانی" },
];

export const commonReceptionItems: { key: CommonReceptionKey; label: string }[] = [
  { key: "all", label: "همه" },
  { key: "trending", label: "در حال رشد" },
  { key: "popular", label: "پرطرفدار" },
  { key: "new", label: "تازه‌ها" },
];

export const quickSearchesByType: Record<ContentTypeKey, string[]> = {
  all: [
    "محصولات ایرانی",
    "ایده قابل تست",
    "دعوت فعال",
    "دموی محصول",
    "ابزار مدیریت پروژه",
  ],
  products: quickSearches,
  ideas: [
    "ایده قابل تست",
    "ماکاپ محصول",
    "پروتوتایپ آماده",
    "همراهی با ایده",
    "ایده نزدیک لانچ",
  ],
  campaigns: [
    "دعوت فعال",
    "همراهی نزدیک هدف",
    "پاداش ویژه",
    "تحویل نزدیک",
    "سازنده احرازشده",
  ],
};

export const sidebarPopularByType: Record<ContentTypeKey, string[]> = {
  all: [
    "محصول ایرانی آماده استفاده",
    "ایده قابل تست",
    "دعوت به همراهی فعال",
    "دموی محصول تازه",
  ],
  products: sidebarPopular,
  ideas: [
    "ایده قابل اعتبارسنجی",
    "پروتوتایپ ایرانی",
    "ایده آماده کمپین",
    "دموی محصول تازه",
  ],
  campaigns: [
    "دعوت‌های فعال",
    "دعوت‌های موفق‌شده",
    "تحویل نزدیک",
    "پاداش‌های همراهی",
  ],
};


export const INITIAL_REST_RESULTS_COUNT = 6;
export const LOAD_MORE_RESULTS_COUNT = 6;
export const numberFa = new Intl.NumberFormat("fa-IR");
