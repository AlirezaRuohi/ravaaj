import { ravajSearchItems } from "@/data/ravaj-search-data";
import { normalizeRavajBadges } from "@/lib/ravaj-badges";

export type HamrahiSummary = {
  id: number; slug: string; title: string; subtitle: string; description: string; category: string; stage: string; gift: string; badges: string[]; image: string; tone: "shop" | "education" | "travel" | "city" | "code" | "price" | "booking" | "plant"; maker: string; makerRole: string; avatar: string; collected: number; goal: number; companions: number; daysLeft: number; createdAt: string; verified?: boolean;
};

export const hamrahiItems: HamrahiSummary[] = [
  {
    id: 1,
    slug: "instagram-order-manager",
    title: "پنل پاسخگویی فروشگاه",
    subtitle: "مدیریت سفارش اینستاگرام",
    description:
      "پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی.",
    category: "فروشگاه",
    stage: "دموی آماده",
    gift: "یک ماه رایگان",
    badges: ["دعوت فعال", "نزدیک هدف"],
    image: "/images/hamrahi/cards/instagram-order-manager.webp",
    tone: "shop",
    maker: "الهام اسدی",
    makerRole: "صاحب فروشگاه",
    avatar: "ا",
    collected: 5_000_000,
    goal: 6_400_000,
    companions: 62,
    daysLeft: 5,
    createdAt: "2026-05-26",
    verified: true,
  },
  {
    id: 2,
    slug: "kids-education-kit",
    title: "کیت آموزشی کودک",
    subtitle: "بسته آموزشی تعاملی",
    description:
      "بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای.",
    category: "آموزش",
    stage: "نمونه اولیه",
    gift: "یک ماه رایگان",
    badges: ["دعوت فعال", "سازنده تاییدشده"],
    image: "/images/hamrahi/cards/kids-education-kit.webp",
    tone: "education",
    maker: "مبینا راهی",
    makerRole: "طراح آموزشی",
    avatar: "م",
    collected: 1_850_000,
    goal: 2_900_000,
    companions: 25,
    daysLeft: 9,
    createdAt: "2026-05-25",
    verified: true,
  },
  {
    id: 3,
    slug: "travel-cost-splitter",
    title: "اپ تقسیم سفر گروهی",
    subtitle: "تقسیم هزینه سفر",
    description:
      "اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی.",
    category: "حمل‌ونقل",
    stage: "بتا",
    gift: "اعتبار خرید",
    badges: ["دعوت فعال", "دارای دمو"],
    image: "/images/hamrahi/cards/travel-cost-splitter.webp",
    tone: "travel",
    maker: "سارا صمدی",
    makerRole: "بنیان‌گذار",
    avatar: "س",
    collected: 3_400_000,
    goal: 5_300_000,
    companions: 56,
    daysLeft: 4,
    createdAt: "2026-05-24",
  },
  {
    id: 4,
    slug: "city-services-search",
    title: "جست‌وجوی هوشمند خدمات شهری",
    subtitle: "پیدا کردن متخصص محلی",
    description:
      "جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره.",
    category: "خدمات شهری",
    stage: "نمونه اولیه",
    gift: "تخفیف ویژه",
    badges: ["تازه", "دعوت فعال"],
    image: "/images/hamrahi/cards/city-services-search.webp",
    tone: "city",
    maker: "سجاد قاسمی",
    makerRole: "طراح سرویس",
    avatar: "س",
    collected: 2_200_000,
    goal: 4_200_000,
    companions: 40,
    daysLeft: 13,
    createdAt: "2026-05-23",
  },
  {
    id: 5,
    slug: "web-plugin-builder",
    title: "پلتفرم ساخت افزونه وب",
    subtitle: "افزونه‌ساز ساده",
    description:
      "ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی.",
    category: "ابزار وب",
    stage: "دموی آماده",
    gift: "دسترسی زودتر",
    badges: ["دعوت فعال", "سازنده تاییدشده"],
    image: "/images/hamrahi/cards/web-plugin-builder.webp",
    tone: "code",
    maker: "نوید مرادی",
    makerRole: "توسعه‌دهنده",
    avatar: "ن",
    collected: 3_700_000,
    goal: 6_200_000,
    companions: 48,
    daysLeft: 7,
    createdAt: "2026-05-22",
    verified: true,
  },
  {
    id: 6,
    slug: "price-compare-store",
    title: "سرویس مقایسه قیمت",
    subtitle: "مقایسه کالای فروشگاهی",
    description:
      "مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت.",
    category: "مالی",
    stage: "بتا",
    gift: "تخفیف ویژه",
    badges: ["دارای دمو", "دعوت فعال"],
    image: "/images/hamrahi/cards/price-compare-store.webp",
    tone: "price",
    maker: "بهرام شفیعی",
    makerRole: "تحلیل‌گر محصول",
    avatar: "ب",
    collected: 4_000_000,
    goal: 5_500_000,
    companions: 80,
    daysLeft: 10,
    createdAt: "2026-05-21",
  },
  {
    id: 7,
    slug: "appointment-manager",
    title: "اپ مدیریت نوبت",
    subtitle: "نوبت‌دهی کسب‌وکارها",
    description:
      "مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها.",
    category: "خدمات شهری",
    stage: "آماده عرضه",
    gift: "یک ماه رایگان",
    badges: ["دعوت فعال", "تازه"],
    image: "/images/hamrahi/cards/appointment-manager.webp",
    tone: "booking",
    maker: "الهام دهقانی",
    makerRole: "مدیر عملیات",
    avatar: "ا",
    collected: 8_300_000,
    goal: 9_500_000,
    companions: 65,
    daysLeft: 15,
    createdAt: "2026-05-20",
  },
  {
    id: 8,
    slug: "smart-plant-box",
    title: "جعبه گیاه هوشمند",
    subtitle: "نگهداری هوشمند گیاه",
    description:
      "گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل.",
    category: "خانه و زندگی",
    stage: "نمونه اولیه",
    gift: "دسترسی زودتر",
    badges: ["دعوت فعال", "نزدیک هدف"],
    image: "/images/hamrahi/cards/smart-plant-box.webp",
    tone: "plant",
    maker: "میلاد طاهری",
    makerRole: "طراح سخت‌افزار",
    avatar: "م",
    collected: 2_750_000,
    goal: 3_400_000,
    companions: 52,
    daysLeft: 6,
    createdAt: "2026-05-19",
  },
];

const generatedHamrahiCache = new Map<string, HamrahiSummary>();
function getCampaignSearchItems() { return ravajSearchItems.filter((entry) => { const rawKind = entry.kind ?? entry.type ?? entry.itemType ?? entry.contentType; return rawKind === "campaigns" || rawKind === "campaign"; }); }
function createGeneratedHamrahi(slug?: string): HamrahiSummary | undefined {
  if (!slug) return undefined;
  const item = ravajSearchItems.find((entry) => { const rawKind = entry.kind ?? entry.type ?? entry.itemType ?? entry.contentType; return entry.id === slug && (rawKind === "campaigns" || rawKind === "campaign"); });
  if (!item) return undefined;
  const collected = typeof item.raisedAmount === "number" ? item.raisedAmount : Number(item.raisedAmount ?? 0) || item.popularity * 110000;
  const goal = typeof item.targetAmount === "number" ? item.targetAmount : Number(item.targetAmount ?? 0) || Math.max(collected + 900000, item.popularity * 170000);
  const companions = item.supporters ?? item.backers ?? Math.max(12, item.comments);
  const generated: HamrahiSummary = { id: 1000 + generatedHamrahiCache.size, slug: item.id, title: item.title, subtitle: item.subtitle, description: item.description, category: item.category, stage: item.stage ?? "در حال اجرا", gift: item.rewardLabel ?? "هدیه همراهی", badges: normalizeRavajBadges(item.tags.length ? item.tags : ["جذب همراه", "در حال اجرا"], 3), image: "/images/hamrahi/cards/instagram-order-manager.webp", tone: "shop", maker: `تیم ${item.title}`, makerRole: "سازنده دعوت به همراهی", avatar: item.title.slice(0, 1), collected, goal, companions, daysLeft: 10, createdAt: item.createdAt, verified: Boolean(item.isVerified) };
  generatedHamrahiCache.set(slug, generated); return generated;
}
export function listHamrahiItems() { const generated = getCampaignSearchItems().filter((item) => !hamrahiItems.some((hamrahi) => hamrahi.slug === item.id)).map((item) => createGeneratedHamrahi(item.id)).filter((item): item is HamrahiSummary => Boolean(item)); return [...hamrahiItems, ...generated]; }
export function getHamrahiBySlug(slug?: string) { if (!slug) return undefined; return hamrahiItems.find((item) => item.slug === slug) ?? generatedHamrahiCache.get(slug) ?? createGeneratedHamrahi(slug); }
export function formatToman(value: number) { return `${new Intl.NumberFormat("fa-IR").format(value)} تومان`; }
