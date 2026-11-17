import { ravajSearchItems } from "@/data/ravaj-search-data";
import { normalizeRavajBadge } from "@/lib/ravaj-badges";

export type NeedCategory =
  | "همه نیازها"
  | "اپلیکیشن"
  | "وب‌سایت"
  | "محصول فیزیکی"
  | "ابزار دیجیتال"
  | "کسب‌وکار"
  | "خانه و سبک زندگی";

export type NeedStatus = "بدون راه‌حل" | "در حال ساخت" | "محصول مرتبط دارد";

export type NeedListItem = {
  id: number;
  slug: string;
  title: string;
  description: string;
  category: Exclude<NeedCategory, "همه نیازها">;
  status: NeedStatus;
  imageTone: "travel" | "city" | "key" | "shop" | "invoice" | "wallet";
  image: string;
  supportCount: number;
  readyCount: number;
  collectedAmount: number;
  hot?: boolean;
  createdAt: string;
};

export type NeedDetail = {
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
  expectedPrice: number;
  weeklyGrowth: number;
};

export const needCardImages = [
  "/images/needs/cards/group-travel-cost-splitter.webp",
  "/images/needs/cards/local-services-price-compare.webp",
  "/images/needs/cards/smart-lost-item-tracker.webp",
  "/images/needs/cards/local-business-booking-system.webp",
  "/images/needs/cards/freelancer-online-invoice-tool.webp",
  "/images/needs/cards/subscription-manager-app.webp",
  "/images/needs/cards/family-medicine-manager-app.webp",
  "/images/needs/cards/local-carpool-finder.webp",
  "/images/needs/cards/freelancer-contract-management-tool.webp",
  "/images/needs/cards/smart-indoor-plant-monitor.webp",
] as const;


export const ravajNeeds: NeedListItem[] = [
  {
    id: 1,
    slug: "group-travel-expense-app",
    title: "اپلیکیشن تقسیم هزینه سفر گروهی",
    description:
      "اپلیکیشنی که هزینه‌های سفر گروهی را ساده و شفاف بین همه تقسیم کند.",
    category: "اپلیکیشن",
    status: "بدون راه‌حل",
    imageTone: "travel",
    image: needCardImages[0],
    supportCount: 734,
    readyCount: 87,
    collectedAmount: 34000000,
    createdAt: "2026-05-23",
  },
  {
    id: 2,
    slug: "local-services-price-comparison",
    title: "ابزار مقایسه قیمت خدمات شهری",
    description:
      "وب‌سایتی برای مقایسه قیمت و کیفیت خدمات شهری در محله‌های مختلف.",
    category: "وب‌سایت",
    status: "در حال ساخت",
    imageTone: "city",
    image: needCardImages[1],
    supportCount: 365,
    readyCount: 42,
    collectedAmount: 75000000,
    hot: true,
    createdAt: "2026-05-22",
  },
  {
    id: 3,
    slug: "smart-finder-gadget",
    title: "تگ هوشمند پیدا کردن اشیای گمشده",
    description:
      "محصول کوچکی که به وسایل بند می‌شود و با موبایل مکانشان را پیدا می‌کنید.",
    category: "محصول فیزیکی",
    status: "محصول مرتبط دارد",
    imageTone: "key",
    image: needCardImages[2],
    supportCount: 487,
    readyCount: 193,
    collectedAmount: 126800000,
    createdAt: "2026-05-20",
  },
  {
    id: 4,
    slug: "local-business-booking-system",
    title: "سامانه رزرو نوبت کسب‌وکارهای محلی",
    description:
      "سامانه‌ای برای رزرو آنلاین نوبت در آرایشگاه‌ها، کلینیک‌ها و خدمات محلی.",
    category: "وب‌سایت",
    status: "بدون راه‌حل",
    imageTone: "shop",
    image: needCardImages[3],
    supportCount: 216,
    readyCount: 94,
    collectedAmount: 27000000,
    createdAt: "2026-05-19",
  },
  {
    id: 5,
    slug: "freelancer-online-invoice-tool",
    title: "ابزار ساخت فاکتور آنلاین برای فریلنسرها",
    description:
      "ابزار ساده و سریع برای ساخت فاکتور حرفه‌ای و ارسال برای مشتری.",
    category: "ابزار دیجیتال",
    status: "در حال ساخت",
    imageTone: "invoice",
    image: needCardImages[4],
    supportCount: 312,
    readyCount: 125,
    collectedAmount: 42600000,
    createdAt: "2026-05-18",
  },
  {
    id: 6,
    slug: "subscription-manager-app",
    title: "پلتفرم ساده مدیریت اشتراک‌ها",
    description:
      "اپلیکیشنی برای مدیریت همه اشتراک‌ها و پرداخت‌ها و هشدار تمدید.",
    category: "اپلیکیشن",
    status: "بدون راه‌حل",
    imageTone: "wallet",
    image: needCardImages[5],
    supportCount: 281,
    readyCount: 110,
    collectedAmount: 36500000,
    createdAt: "2026-05-16",
  },
  {
    id: 7,
    slug: "family-medicine-manager-app",
    title: "اپلیکیشن مدیریت داروهای خانواده",
    description:
      "یادآوری مصرف دارو، ثبت نسخه‌ها و هشدار تداخل برای اعضای خانواده.",
    category: "اپلیکیشن",
    status: "در حال ساخت",
    imageTone: "wallet",
    image: needCardImages[6],
    supportCount: 429,
    readyCount: 76,
    collectedAmount: 58300000,
    hot: true,
    createdAt: "2026-05-14",
  },
  {
    id: 8,
    slug: "local-carpool-finder",
    title: "وب‌سایت پیدا کردن هم‌مسیر محلی",
    description:
      "پلتفرمی برای پیدا کردن هم‌مسیرهای مطمئن در مسیرهای روزانه و شهری.",
    category: "وب‌سایت",
    status: "بدون راه‌حل",
    imageTone: "travel",
    image: needCardImages[7],
    supportCount: 354,
    readyCount: 52,
    collectedAmount: 31500000,
    createdAt: "2026-05-13",
  },
  {
    id: 9,
    slug: "freelancer-contract-management-tool",
    title: "ابزار مدیریت قراردادهای فریلنسری",
    description:
      "ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها.",
    category: "ابزار دیجیتال",
    status: "محصول مرتبط دارد",
    imageTone: "invoice",
    image: needCardImages[8],
    supportCount: 518,
    readyCount: 149,
    collectedAmount: 91700000,
    createdAt: "2026-05-12",
  },
  {
    id: 10,
    slug: "smart-indoor-plant-monitor",
    title: "محصول هوشمند پایش گیاهان آپارتمانی",
    description:
      "سنسور کوچک برای سنجش رطوبت خاک، نور و یادآوری زمان آبیاری.",
    category: "محصول فیزیکی",
    status: "در حال ساخت",
    imageTone: "key",
    image: needCardImages[9],
    supportCount: 641,
    readyCount: 88,
    collectedAmount: 102400000,
    createdAt: "2026-05-11",
  },
  {
    id: 11,
    slug: "instagram-order-tool",
    title: "سامانه مدیریت سفارش فروشگاه‌های کوچک",
    description:
      "مدیریت سفارش، موجودی، پیامک وضعیت و گزارش فروش برای فروشگاه‌ها.",
    category: "کسب‌وکار",
    status: "بدون راه‌حل",
    imageTone: "shop",
    image: needCardImages[0],
    supportCount: 296,
    readyCount: 67,
    collectedAmount: 48400000,
    createdAt: "2026-05-10",
  },
  {
    id: 12,
    slug: "meal-planner-app",
    title: "اپلیکیشن برنامه‌ریزی وعده‌های غذایی",
    description:
      "پیشنهاد غذای هفتگی، لیست خرید و محاسبه هزینه مواد اولیه.",
    category: "خانه و سبک زندگی",
    status: "محصول مرتبط دارد",
    imageTone: "city",
    image: needCardImages[1],
    supportCount: 583,
    readyCount: 204,
    collectedAmount: 78200000,
    createdAt: "2026-05-09",
  },
  {
    id: 13,
    slug: "social-media-analytics-dashboard",
    title: "داشبورد ساده تحلیل شبکه‌های اجتماعی",
    description:
      "نمایش رشد، بهترین پست‌ها و پیشنهاد زمان انتشار برای کسب‌وکارها.",
    category: "ابزار دیجیتال",
    status: "در حال ساخت",
    imageTone: "city",
    image: needCardImages[2],
    supportCount: 472,
    readyCount: 121,
    collectedAmount: 66800000,
    createdAt: "2026-05-08",
  },
  {
    id: 14,
    slug: "coworking-space-reservation",
    title: "پلتفرم رزرو فضای کار اشتراکی",
    description:
      "جستجو، مقایسه قیمت و رزرو میز یا اتاق جلسه در شهرهای مختلف.",
    category: "وب‌سایت",
    status: "بدون راه‌حل",
    imageTone: "shop",
    image: needCardImages[3],
    supportCount: 388,
    readyCount: 69,
    collectedAmount: 54200000,
    createdAt: "2026-05-07",
  },
  {
    id: 15,
    slug: "home-water-leak-alert-device",
    title: "دستگاه کوچک هشدار نشتی آب خانه",
    description:
      "سنسور ارزان برای تشخیص نشتی زیر سینک، ماشین لباسشویی و حمام.",
    category: "محصول فیزیکی",
    status: "در حال ساخت",
    imageTone: "key",
    image: needCardImages[4],
    supportCount: 753,
    readyCount: 176,
    collectedAmount: 138900000,
    hot: true,
    createdAt: "2026-05-06",
  },
  {
    id: 16,
    slug: "home-chores-planner-app",
    title: "اپلیکیشن ثبت و تقسیم کارهای خانه",
    description:
      "تقسیم کارهای خانه بین اعضا، امتیازدهی و یادآوری کارهای تکراری.",
    category: "خانه و سبک زندگی",
    status: "بدون راه‌حل",
    imageTone: "wallet",
    image: needCardImages[5],
    supportCount: 331,
    readyCount: 55,
    collectedAmount: 29800000,
    createdAt: "2026-05-05",
  },
  {
    id: 17,
    slug: "no-code-product-page-builder",
    title: "ابزار ساخت صفحه معرفی محصول بدون کدنویسی",
    description:
      "ساخت لندینگ پیج، فرم انتظار و اتصال به پرداخت با چند کلیک.",
    category: "ابزار دیجیتال",
    status: "محصول مرتبط دارد",
    imageTone: "invoice",
    image: needCardImages[6],
    supportCount: 612,
    readyCount: 213,
    collectedAmount: 156300000,
    createdAt: "2026-05-04",
  },
  {
    id: 18,
    slug: "local-private-tutor-finder",
    title: "سامانه پیدا کردن مربی خصوصی محلی",
    description:
      "جستجو و رزرو مربی آموزشی، ورزشی یا هنری نزدیک محل زندگی.",
    category: "وب‌سایت",
    status: "در حال ساخت",
    imageTone: "travel",
    image: needCardImages[7],
    supportCount: 407,
    readyCount: 92,
    collectedAmount: 60400000,
    createdAt: "2026-05-03",
  },
];


export function listNeeds(): NeedListItem[] {
  return ravajNeeds;
}

export function getNeedBySlug(slug?: string): NeedListItem | undefined {
  if (!slug) return undefined;
  return ravajNeeds.find((need) => need.slug === slug);
}

const needDetailOverrides: Record<string, Partial<NeedDetail>> = {
  "building-charge-app": {
    slug: "building-charge-app",
    category: "اپلیکیشن",
    tag: "ترند",
    title: "اپلیکیشن هوشمند مدیریت شارژ ساختمان",
    description: "ابزاری برای محاسبه خودکار شارژ، یادآوری پرداخت، گزارش شفاف و پرداخت آنلاین که کار مدیر ساختمان و ساکنان را ساده‌تر می‌کند.",
    author: "الهام رضایی",
    rank: "رتبه ۳ در اپلیکیشن‌ها",
    supportCount: 2450,
    testers: 980,
    payers: 312,
    followers: 1340,
    expectedPrice: 24800,
    weeklyGrowth: 18,
  },
  "fabric-planner": {
    category: "محصول فیزیکی",
    tag: "آماده ساخت",
    title: "برنامه‌ریز پارچه و دوخت سفارشی",
    description: "ایده‌ای برای کمک به کارگاه‌های کوچک و خیاط‌ها جهت مدیریت سفارش، اندازه‌گیری، پارچه و زمان تحویل.",
    author: "جامعه رواج",
    rank: "فرصت مناسب سازنده‌ها",
  },
  "portable-desk-lamp": {
    category: "محصول فیزیکی",
    tag: "در حال بررسی",
    title: "چراغ مطالعه قابل حمل برای میزهای کوچک",
    description: "محصولی سبک برای میز کار، خوابگاه و مطالعه که نور قابل تنظیم و باتری داخلی داشته باشد.",
    author: "جامعه رواج",
    rank: "ایده قابل تست",
  },
  "building-services": {
    category: "کسب‌وکار",
    tag: "نیاز پرتکرار",
    title: "درخواست خدمات ساختمان",
    description: "نیازی برای ثبت، پیگیری و مقایسه خدمات ساختمانی مثل تعمیرات، نظافت، نگهداری و مدیریت درخواست‌های ساکنان.",
    author: "کاربران رواج",
    rank: "نیاز مرتبط با مدیریت ساختمان",
    supportCount: 1200,
    testers: 280,
    payers: 96,
    followers: 1480,
    expectedPrice: 22000,
    weeklyGrowth: 14,
  },
  "building-insurance": {
    category: "کسب‌وکار",
    tag: "بازار واضح",
    title: "پلتفرم بیمه جمعی ساختمان",
    description: "ایده‌ای برای ساده‌سازی انتخاب، خرید و تمدید بیمه‌های مشترک ساختمان با گزارش شفاف برای ساکنان.",
    author: "کاربران رواج",
    rank: "ایده مرتبط با ساختمان",
    supportCount: 890,
    testers: 210,
    payers: 74,
    followers: 1100,
    expectedPrice: 26000,
    weeklyGrowth: 11,
  },
  "building-inspection": {
    category: "کسب‌وکار",
    tag: "آماده ساخت",
    title: "سامانه بازرسی آنلاین ساختمان",
    description: "سامانه‌ای برای ثبت گزارش‌های بازرسی، چک‌لیست نگهداری و پیگیری وضعیت فنی ساختمان در بازه‌های مشخص.",
    author: "کاربران رواج",
    rank: "ایده آماده بررسی",
    supportCount: 1300,
    testers: 310,
    payers: 102,
    followers: 1610,
    expectedPrice: 24000,
    weeklyGrowth: 16,
  },
};

function detailFromListItem(item: NeedListItem): NeedDetail {
  return {
    slug: item.slug,
    category: item.category,
    tag: normalizeRavajBadge(item.hot ? "نیاز فوری" : item.status === "در حال ساخت" ? "در حال بررسی" : item.status === "محصول مرتبط دارد" ? "آماده ساخت" : "حل‌نشده"),
    title: item.title,
    description: item.description,
    author: "کاربران رواج",
    rank: item.hot ? "نیاز داغ در رواج" : "نیاز ثبت‌شده در رواج",
    supportCount: item.supportCount,
    testers: item.readyCount,
    payers: Math.max(4, Math.round(item.readyCount / 3)),
    followers: item.supportCount + item.readyCount,
    expectedPrice: Math.max(18000, Math.round(item.collectedAmount / Math.max(1, item.supportCount))),
    weeklyGrowth: item.hot ? 18 : Math.max(5, Math.round(item.supportCount / 45)),
  };
}

function makeNeedFromSearchItem(slug: string): NeedDetail | undefined {
  const item = ravajSearchItems.find((entry) => {
    const rawKind = entry.kind ?? entry.type ?? entry.itemType ?? entry.contentType;
    return entry.id === slug && (rawKind === "ideas" || rawKind === "idea");
  });

  if (!item) return undefined;
  const ideaMetrics = item as typeof item & { interestedCount?: number; testerCount?: number; willingToPayCount?: number };

  return {
    slug: item.id,
    category: item.subtitle || "ایده و پیش‌نمایش",
    tag: normalizeRavajBadge(item.hasPrototype ? "پروتوتایپ" : item.hasMockup ? "ماکاپ" : "ایده خام"),
    title: item.title,
    description: item.description,
    author: `سازنده ${item.title}`,
    rank: "ایده ثبت‌شده در رواج",
    supportCount: ideaMetrics.interestedCount ?? item.popularity * 12,
    testers: ideaMetrics.testerCount ?? (item.isTestable ? item.comments : Math.max(8, Math.round(item.comments / 2))),
    payers: ideaMetrics.willingToPayCount ?? Math.max(4, Math.round(item.popularity / 3)),
    followers: item.views ?? 0,
    expectedPrice: 24000 + item.growth * 1200,
    weeklyGrowth: item.growth,
  };
}

export function getNeedDetailBySlug(slug?: string): NeedDetail | undefined {
  if (!slug) return undefined;
  const override = needDetailOverrides[slug];
  const listDetail = detailFromListItem(getNeedBySlug(slug) ?? ravajNeeds[0]);
  if (override) return { ...listDetail, ...override, slug };
  const item = getNeedBySlug(slug);
  if (item) return detailFromListItem(item);
  return makeNeedFromSearchItem(slug);
}

export function makeMissingNeedDetail(slug?: string): NeedDetail {
  return {
    slug: slug || "unknown-need",
    category: "ایده و پیش‌نمایش",
    tag: "پیدا نشد",
    title: "این ایده یا نیاز در رواج پیدا نشد",
    description: "ممکن است لینک تغییر کرده باشد یا این ایده هنوز منتشر نشده باشد. از صفحه کاش یکی می‌ساخت می‌توانی نیازها و ایده‌های فعال را ببینی.",
    author: "رواج",
    rank: "منتشر نشده",
    supportCount: 0,
    testers: 0,
    payers: 0,
    followers: 0,
    expectedPrice: 0,
    weeklyGrowth: 0,
  };
}
