"use client";
// صفحه همراهی ها
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BarChart3,
  Bookmark,
  Box,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronDown,
  Code2,
  Gift,
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  PackageCheck,
  Plus,
  Rocket,
  Search,
  ShoppingBag,
  Sparkles,
  Target,
  Truck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

/**
 * مسیر عکس‌های آماده صفحه.
 * فایل‌ها را داخل public/images/hamrahi قرار بده.
 * در Next.js مسیرها بدون public صدا زده می‌شوند.
 */
const bannerAssets = {
  hero: "/images/hamrahi/hero-banner.webp",
  featured: "/images/hamrahi/featured-banner.png",
  cta: "/images/hamrahi/cta-banner.webp",
  ctaSection: "/images/hamrahi/cta-section.webp",
} as const;

/**
 * مسیر عکس کارت‌ها. عکس هر دعوت را می‌توانی با همین نام‌ها داخل پوشه زیر قرار بدهی:
 * public/images/hamrahi/cards
 */
const cardAssets = {
  instagramOrder: "/images/hamrahi/cards/instagram-order-manager.png",
  kidsEducation: "/images/hamrahi/cards/kids-education-kit.png",
  travelSplitter: "/images/hamrahi/cards/travel-cost-splitter.png",
  cityServices: "/images/hamrahi/cards/city-services-search.png",
  webPlugin: "/images/hamrahi/cards/web-plugin-builder.png",
  priceCompare: "/images/hamrahi/cards/price-compare-store.png",
  appointment: "/images/hamrahi/cards/appointment-manager.png",
  smartPlant: "/images/hamrahi/cards/smart-plant-box.png",
} as const;

type QuickFilter =
  | "همه"
  | "دعوت فعال"
  | "نزدیک هدف"
  | "تازه"
  | "زمان رو به پایان"
  | "دارای دمو"
  | "سازنده تاییدشده";

type InvitationCategory =
  | "همه دسته‌بندی‌ها"
  | "فروشگاه"
  | "حمل‌ونقل"
  | "خدمات شهری"
  | "آموزش"
  | "ابزار وب"
  | "مالی"
  | "سلامت"
  | "خانه و زندگی";

type BuildStage =
  | "همه مرحله‌ها"
  | "ایده"
  | "نمونه اولیه"
  | "دموی آماده"
  | "بتا"
  | "آماده عرضه";
type GiftKind =
  | "همه هدیه‌ها"
  | "یک ماه رایگان"
  | "تخفیف ویژه"
  | "دسترسی زودتر"
  | "اعتبار خرید"
  | "هدیه اختصاصی";
type SortKey = "suggested" | "closest" | "funded" | "supporters" | "newest";
type ArtTone =
  | "shop"
  | "education"
  | "travel"
  | "city"
  | "code"
  | "price"
  | "booking"
  | "plant";

type Invitation = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: Exclude<InvitationCategory, "همه دسته‌بندی‌ها">;
  stage: Exclude<BuildStage, "همه مرحله‌ها">;
  gift: Exclude<GiftKind, "همه هدیه‌ها">;
  badges: Exclude<QuickFilter, "همه">[];
  image: string;
  tone: ArtTone;
  maker: string;
  makerRole: string;
  avatar: string;
  collected: number;
  goal: number;
  companions: number;
  daysLeft: number;
  createdAt: string;
  verified?: boolean;
};

type Stat = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone: "violet" | "orange" | "green" | "blue";
};

const quickFilters: QuickFilter[] = [
  "همه",
  "دعوت فعال",
  "نزدیک هدف",
  "تازه",
  "زمان رو به پایان",
  "دارای دمو",
  "سازنده تاییدشده",
];

const categories: InvitationCategory[] = [
  "همه دسته‌بندی‌ها",
  "فروشگاه",
  "حمل‌ونقل",
  "خدمات شهری",
  "آموزش",
  "ابزار وب",
  "مالی",
  "سلامت",
  "خانه و زندگی",
];

const buildStages: BuildStage[] = [
  "همه مرحله‌ها",
  "ایده",
  "نمونه اولیه",
  "دموی آماده",
  "بتا",
  "آماده عرضه",
];

const giftKinds: GiftKind[] = [
  "همه هدیه‌ها",
  "یک ماه رایگان",
  "تخفیف ویژه",
  "دسترسی زودتر",
  "اعتبار خرید",
  "هدیه اختصاصی",
];

const sortOptions: { value: SortKey; label: string }[] = [
  { value: "suggested", label: "پیشنهادی" },
  { value: "closest", label: "نزدیک‌ترین به هدف" },
  { value: "funded", label: "بیشترین حمایت مالی" },
  { value: "supporters", label: "بیشترین همراه" },
  { value: "newest", label: "جدیدترین" },
];

const invitations: Invitation[] = [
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
    image: cardAssets.instagramOrder,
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
    image: cardAssets.kidsEducation,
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
    image: cardAssets.travelSplitter,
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
    image: cardAssets.cityServices,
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
    image: cardAssets.webPlugin,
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
    image: cardAssets.priceCompare,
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
    image: cardAssets.appointment,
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
    image: cardAssets.smartPlant,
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

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

const buttonMotion =
  "group/button relative isolate cursor-pointer overflow-hidden transition-all duration-300 ease-out will-change-transform hover:-translate-y-1 hover:scale-[1.015] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:scale-100";

const primaryButtonMotion = cn(
  buttonMotion,
  "hover:shadow-[0_22px_48px_rgba(124,58,237,.32)]",
);
const secondaryButtonMotion = cn(
  buttonMotion,
  "hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_34px_rgba(124,58,237,.12)]",
);
const orangeButtonMotion = cn(
  buttonMotion,
  "hover:border-orange-300 hover:bg-orange-50 hover:shadow-[0_18px_38px_rgba(245,158,11,.16)]",
);
const darkButtonMotion = cn(
  buttonMotion,
  "hover:shadow-[0_18px_40px_rgba(15,23,42,.18)]",
);
const iconButtonMotion =
  "cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:scale-105 hover:shadow-[0_14px_26px_rgba(124,58,237,.16)] active:translate-y-0 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100";
const iconMotion =
  "transition-transform duration-300 group-hover/button:scale-110";
const arrowMotion =
  "transition-transform duration-300 group-hover/button:-translate-x-1";

function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatToman(value: number) {
  return `${toPersianDigits(value.toLocaleString("fa-IR"))} تومان`;
}

function formatCompactToman(value: number) {
  const million = value / 1_000_000;
  const label = Number.isInteger(million)
    ? million.toFixed(0)
    : million.toFixed(1);
  return `${toPersianDigits(label)} م`;
}

function percentOf(invitation: Pick<Invitation, "collected" | "goal">) {
  return Math.min(
    100,
    Math.round((invitation.collected / invitation.goal) * 100),
  );
}

function getResponsiveInvitationPageSize() {
  if (typeof window === "undefined") return 8;

  const width = window.innerWidth;

  // Desktop: 4 columns × 2 rows
  if (width >= 1280) return 8;

  // 1024px / tablet landscape: 3 columns × 2 rows
  if (width >= 1024) return 6;

  // Tablet: 2 columns × 2 rows
  if (width >= 640) return 4;

  // Mobile: one comfortable vertical page
  return 4;
}

function useResponsiveInvitationPageSize() {
  const [pageSize, setPageSize] = useState(8);

  useEffect(() => {
    function updatePageSize() {
      setPageSize(getResponsiveInvitationPageSize());
    }

    updatePageSize();
    window.addEventListener("resize", updatePageSize);

    return () => window.removeEventListener("resize", updatePageSize);
  }, []);

  return pageSize;
}

function quickFilterMatches(item: Invitation, active: QuickFilter) {
  if (active === "همه") return true;
  if (active === "نزدیک هدف") return percentOf(item) >= 75;
  if (active === "زمان رو به پایان") return item.daysLeft <= 4;
  return item.badges.includes(active);
}

function toneClasses(tone: Stat["tone"]) {
  if (tone === "orange") return "bg-orange-50 text-orange-500 ring-orange-100";
  if (tone === "green")
    return "bg-emerald-50 text-emerald-600 ring-emerald-100";
  if (tone === "blue") return "bg-sky-50 text-sky-600 ring-sky-100";
  return "bg-violet-50 text-violet-600 ring-violet-100";
}

function badgeClasses(label: string) {
  if (label.includes("نزدیک"))
    return "bg-orange-50 text-orange-500 ring-orange-100";
  if (label.includes("تازه")) return "bg-rose-50 text-rose-500 ring-rose-100";
  if (label.includes("دمو")) return "bg-sky-50 text-sky-600 ring-sky-100";
  if (label.includes("تایید"))
    return "bg-emerald-50 text-emerald-600 ring-emerald-100";
  if (label.includes("زمان"))
    return "bg-amber-50 text-amber-600 ring-amber-100";
  return "bg-violet-50 text-violet-600 ring-violet-100";
}

export default function RavajHamrahiPage() {
  const [search, setSearch] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("همه");
  const [category, setCategory] =
    useState<InvitationCategory>("همه دسته‌بندی‌ها");
  const [stage, setStage] = useState<BuildStage>("همه مرحله‌ها");
  const [gift, setGift] = useState<GiftKind>("همه هدیه‌ها");
  const [sort, setSort] = useState<SortKey>("suggested");
  const [supportedIds, setSupportedIds] = useState<number[]>([1]);
  const [savedIds, setSavedIds] = useState<number[]>([8]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = useResponsiveInvitationPageSize();

  const featured = invitations[0];

  const stats: Stat[] = useMemo(
    () => [
      { label: "دعوت فعال", value: 12, icon: Users, tone: "violet" },
      { label: "نزدیک هدف", value: 4, icon: Target, tone: "orange" },
      { label: "همراه این هفته", value: 348, icon: Users, tone: "green" },
      { label: "هدیه فعال", value: 26, icon: Gift, tone: "violet" },
      { label: "تازه اضافه‌شده", value: 7, icon: Sparkles, tone: "blue" },
    ],
    [],
  );

  const visibleInvitations = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return invitations
      .filter((item) => quickFilterMatches(item, quickFilter))
      .filter(
        (item) => category === "همه دسته‌بندی‌ها" || item.category === category,
      )
      .filter((item) => stage === "همه مرحله‌ها" || item.stage === stage)
      .filter((item) => gift === "همه هدیه‌ها" || item.gift === gift)
      .filter((item) => {
        if (!normalizedSearch) return true;
        return [
          item.title,
          item.subtitle,
          item.description,
          item.category,
          item.stage,
          item.gift,
          item.maker,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);
      })
      .sort((a, b) => {
        if (sort === "closest") return percentOf(b) - percentOf(a);
        if (sort === "funded") return b.collected - a.collected;
        if (sort === "supporters") return b.companions - a.companions;
        if (sort === "newest")
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        const score = (item: Invitation) =>
          percentOf(item) * 8 +
          item.companions * 1.7 +
          item.collected / 170_000 +
          (item.verified ? 25 : 0) -
          item.daysLeft;
        return score(b) - score(a);
      });
  }, [category, gift, quickFilter, search, sort, stage]);

  const totalPages = Math.max(1, Math.ceil(visibleInvitations.length / itemsPerPage));

  const paginatedInvitations = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return visibleInvitations.slice(startIndex, startIndex + itemsPerPage);
  }, [currentPage, itemsPerPage, visibleInvitations]);

  useEffect(() => {
    setCurrentPage(1);
  }, [category, gift, quickFilter, search, sort, stage, itemsPerPage]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  function handlePageChange(page: number) {
    setCurrentPage(page);

    window.requestAnimationFrame(() => {
      document.getElementById("invitations")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function toggleSupport(id: number) {
    setSupportedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function toggleSave(id: number) {
    setSavedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function clearFilters() {
    setSearch("");
    setQuickFilter("همه");
    setCategory("همه دسته‌بندی‌ها");
    setStage("همه مرحله‌ها");
    setGift("همه هدیه‌ها");
    setSort("suggested");
  }

  return (
    <main
      dir="rtl"
      className="relative overflow-hidden bg-[#FCFBFF] text-[#151126]"
    >
      <style jsx global>{`
        @keyframes filterDropdownIn {
          from {
            opacity: 0;
            transform: translateY(-10px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        .filter-dropdown-panel {
          animation: filterDropdownIn 0.18s cubic-bezier(0.2, 0.8, 0.2, 1) both;
          transform-origin: top center;
        }
        button:not(:disabled),
        a[href],
        [role="button"],
        select {
          cursor: pointer;
        }
        button:disabled {
          cursor: not-allowed;
        }
        @media (max-width: 640px) {
          .line-clamp-1,
          .line-clamp-2 {
            overflow-wrap: anywhere;
          }
        }
      `}</style>
      <BackgroundGlow />
      <div className="relative mx-auto w-full max-w-[1536px] px-3 pb-8 pt-[84px] sm:px-5 sm:pb-10 md:pt-[92px] lg:px-8 xl:px-10">
        <Hero stats={stats} />

        <FeaturedInvitation
          invitation={featured}
          isSupported={supportedIds.includes(featured.id)}
          onSupport={toggleSupport}
        />

        <FiltersPanel
          search={search}
          onSearchChange={setSearch}
          quickFilter={quickFilter}
          onQuickFilterChange={setQuickFilter}
          category={category}
          onCategoryChange={setCategory}
          stage={stage}
          onStageChange={setStage}
          gift={gift}
          onGiftChange={setGift}
          sort={sort}
          onSortChange={setSort}
          visibleCount={visibleInvitations.length}
          onClear={clearFilters}
        />

        <section id="invitations" className="mt-8 scroll-mt-24">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                <Users className={cn("h-5 w-5", iconMotion)} />
              </span>
              <h2 className="text-2xl font-black tracking-[-0.04em] text-[#151126] sm:text-3xl">
                همه دعوت‌های همراهی
              </h2>
            </div>
            <p className="hidden text-sm font-bold text-slate-400 md:block">
              {toPersianDigits(visibleInvitations.length)} دعوت مطابق انتخاب شما
            </p>
          </div>

          {visibleInvitations.length > 0 ? (
            <>
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {paginatedInvitations.map((invitation) => (
                  <InvitationCard
                    key={invitation.id}
                    invitation={invitation}
                    isSupported={supportedIds.includes(invitation.id)}
                    isSaved={savedIds.includes(invitation.id)}
                    onSupport={toggleSupport}
                    onSave={toggleSave}
                  />
                ))}
              </div>

              <InvitationPaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                itemsPerPage={itemsPerPage}
                totalItems={visibleInvitations.length}
                onPageChange={handlePageChange}
              />
            </>
          ) : (
            <EmptyState onClear={clearFilters} />
          )}
        </section>

        <TrustSection />
        <HowItWorks />
        <CtaBanner />
      </div>
    </main>
  );
}

function BackgroundGlow() {
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(circle_at_15%_8%,rgba(124,58,237,0.14)_0,transparent_30%),radial-gradient(circle_at_92%_12%,rgba(245,158,11,0.11)_0,transparent_24%),linear-gradient(180deg,#FFFFFF_0%,#FAF7FF_62%,rgba(250,247,255,0)_100%)]" />
      <div className="pointer-events-none absolute right-[6%] top-[290px] h-2 w-2 rounded-full bg-violet-500 shadow-[0_0_28px_rgba(124,58,237,.45)]" />
      <div className="pointer-events-none absolute left-[11%] top-[410px] h-3 w-3 rotate-45 rounded-[4px] bg-amber-300 shadow-[0_0_24px_rgba(245,158,11,.35)]" />
    </>
  );
}

function Hero({ stats }: { stats: Stat[] }) {
  return (
    <section className="pt-2">
      <div className="grid items-center gap-7 md:gap-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-12 lg:[direction:ltr] xl:gap-16">
        <div dir="rtl" className="order-2 lg:order-1">
          <HeroArtwork imageSrc={bannerAssets.hero} />
        </div>

        <div dir="rtl" className="order-1 text-center lg:order-2 lg:text-right">
          <div className="inline-flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2 text-sm font-black text-amber-600 ring-1 ring-amber-100">
            <Gift className="h-4 w-4" />
            دعوت‌های همراهی فعال
          </div>
          <h1 className="mx-auto mt-5 max-w-[690px] text-[clamp(2.25rem,10vw,3.7rem)] font-black leading-[1.18] tracking-[-0.055em] text-[#151126] lg:mx-0 lg:text-6xl xl:text-[72px]">
            ایده‌هایی که دنبال{" "}
            <span className="text-violet-600">اولین همراه‌ها</span> هستند
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[15px] font-semibold leading-8 text-slate-500 sm:text-base lg:mx-0">
            نمونه‌های اولیه، فرصت‌های هم‌ساختن و حمایت‌های کوچک؛ برای این‌که
            ایده‌ها زودتر به محصول واقعی و قابل استفاده تبدیل شوند.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
            <Link
              href="#invitations"
              className={cn(
                primaryButtonMotion,
                "inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)] px-7 text-base font-black text-white shadow-[0_18px_38px_rgba(124,58,237,.28)]",
              )}
            >
              همراهی‌ها را ببین
              <Users className={cn("h-5 w-5", iconMotion)} />
            </Link>
            <Link
              href="#submit"
              className={cn(
                orangeButtonMotion,
                "inline-flex h-14 items-center justify-center gap-2 rounded-2xl border border-orange-300 bg-white px-7 text-base font-black text-orange-500 shadow-[0_14px_30px_rgba(245,158,11,.1)]",
              )}
            >
              ایده‌ام را ثبت کنم
              <Plus className={cn("h-5 w-5", iconMotion)} />
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {stats.map((item) => (
          <StatCard key={item.label} item={item} />
        ))}
      </div>
    </section>
  );
}

function HeroArtwork({ imageSrc }: { imageSrc?: string }) {
  return (
    <div className="relative mx-auto min-h-[360px] w-full max-w-[720px] overflow-hidden rounded-[2.25rem] sm:min-h-[430px] lg:min-h-[465px]">
      <ImageWithFallback
        src={imageSrc}
        alt="بنر دعوت‌های همراهی"
        className="object-contain"
        fallback={<HeroFallback />}
        priority
      />
    </div>
  );
}

function HeroFallback() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-x-12 bottom-6 h-24 rounded-[50%] bg-violet-100/60 blur-3xl" />
      <FloatingCard
        className="right-[9%] top-[8%] rotate-[-7deg]"
        icon={ShoppingBag}
        tone="violet"
        avatars
      />
      <FloatingCard
        className="left-[11%] top-[4%] rotate-[7deg]"
        icon={Heart}
        tone="green"
        small
      />
      <FloatingCard
        className="right-[22%] bottom-[16%] rotate-[5deg]"
        icon={Gift}
        tone="orange"
        avatars
      />
      <FloatingCard
        className="left-[20%] bottom-[25%] rotate-[-5deg]"
        icon={Users}
        tone="violet"
        compact
      />
      <div className="absolute right-[4%] top-[19%] grid h-20 w-20 rotate-[-10deg] place-items-center rounded-[1.7rem] bg-[linear-gradient(135deg,#7C3AED,#B99CFF)] text-white shadow-[0_24px_45px_rgba(124,58,237,.25)]">
        <Gift className="h-10 w-10" />
      </div>
      <div className="absolute left-[5%] bottom-[19%] grid h-20 w-20 rotate-[10deg] place-items-center rounded-full bg-[linear-gradient(135deg,#F97316,#EC4899)] text-white shadow-[0_24px_45px_rgba(236,72,153,.25)]">
        <Sparkles className="h-9 w-9" />
      </div>
      <span className="absolute right-[38%] top-[2%] h-3 w-3 rounded-full bg-violet-500 shadow-[0_0_18px_rgba(124,58,237,.55)]" />
      <span className="absolute left-[9%] top-[40%] h-3 w-3 rotate-45 rounded-[4px] bg-violet-300" />
      <span className="absolute right-[7%] bottom-[17%] h-4 w-4 rotate-45 rounded-[5px] bg-amber-300" />
      <span className="absolute left-[42%] top-[13%] h-5 w-5 rounded-full bg-orange-100 shadow-inner" />
    </div>
  );
}

function FloatingCard({
  className,
  icon: Icon,
  tone,
  avatars,
  small,
  compact,
}: {
  className?: string;
  icon: LucideIcon;
  tone: "violet" | "green" | "orange";
  avatars?: boolean;
  small?: boolean;
  compact?: boolean;
}) {
  const iconClass =
    tone === "green"
      ? "bg-emerald-100 text-emerald-600"
      : tone === "orange"
        ? "bg-orange-100 text-orange-500"
        : "bg-violet-100 text-violet-600";

  return (
    <div
      className={cn(
        "absolute rounded-[1.65rem] border border-white/80 bg-white/90 p-4 shadow-[0_25px_55px_rgba(91,33,182,.13)] backdrop-blur-xl",
        small
          ? "h-[128px] w-[190px]"
          : compact
            ? "h-[115px] w-[210px]"
            : "h-[146px] w-[260px]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "grid h-12 w-12 shrink-0 place-items-center rounded-2xl",
            iconClass,
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
        <div className="flex-1 pt-1">
          <span className="block h-3 w-4/5 rounded-full bg-violet-100" />
          <span className="mt-3 block h-2.5 w-3/5 rounded-full bg-slate-100" />
          <span className="mt-3 block h-2.5 w-5/6 rounded-full bg-violet-200" />
        </div>
      </div>
      {avatars ? (
        <div className="mt-4 flex -space-x-2 space-x-reverse">
          {["م", "س", "ن", "ا"].map((text) => (
            <span
              key={text}
              className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-black text-slate-500"
            >
              {text}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function StatCard({ item }: { item: Stat }) {
  const Icon = item.icon;
  return (
    <div className="rounded-[1.7rem] border border-slate-100 bg-white/90 px-5 py-4 shadow-[0_18px_50px_rgba(76,29,149,.06)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-slate-400">{item.label}</p>
          <p className="mt-2 text-3xl font-black tracking-[-0.04em] text-violet-700">
            {toPersianDigits(item.value)}
          </p>
        </div>
        <span
          className={cn(
            "grid h-[54px] w-[54px] shrink-0 place-items-center rounded-2xl ring-1",
            toneClasses(item.tone),
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
      </div>
    </div>
  );
}

function FiltersPanel({
  search,
  onSearchChange,
  quickFilter,
  onQuickFilterChange,
  category,
  onCategoryChange,
  stage,
  onStageChange,
  gift,
  onGiftChange,
  sort,
  onSortChange,
  visibleCount,
  onClear,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  quickFilter: QuickFilter;
  onQuickFilterChange: (value: QuickFilter) => void;
  category: InvitationCategory;
  onCategoryChange: (value: InvitationCategory) => void;
  stage: BuildStage;
  onStageChange: (value: BuildStage) => void;
  gift: GiftKind;
  onGiftChange: (value: GiftKind) => void;
  sort: SortKey;
  onSortChange: (value: SortKey) => void;
  visibleCount: number;
  onClear: () => void;
}) {
  const [openDropdown, setOpenDropdown] = useState<
    "category" | "stage" | "gift" | "sort" | null
  >(null);
  const selectedSort =
    sortOptions.find((item) => item.value === sort) ?? sortOptions[0];
  const hasSearch = search.trim().length > 0;
  const hasFilters =
    hasSearch ||
    quickFilter !== "همه" ||
    category !== "همه دسته‌بندی‌ها" ||
    stage !== "همه مرحله‌ها" ||
    gift !== "همه هدیه‌ها" ||
    sort !== "suggested";

  useEffect(() => {
    if (!openDropdown) return;

    function closeWhenClickIsOutsideDropdown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-filter-dropdown-panel="true"]')) return;
      if (target.closest('[data-filter-dropdown-trigger="true"]')) return;
      setOpenDropdown(null);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenDropdown(null);
    }

    const listenerTimer = window.setTimeout(() => {
      document.addEventListener(
        "pointerdown",
        closeWhenClickIsOutsideDropdown,
        true,
      );
      document.addEventListener("keydown", closeOnEscape);
    }, 0);

    return () => {
      window.clearTimeout(listenerTimer);
      document.removeEventListener(
        "pointerdown",
        closeWhenClickIsOutsideDropdown,
        true,
      );
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openDropdown]);

  function toggleDropdown(dropdown: "category" | "stage" | "gift" | "sort") {
    setOpenDropdown((current) => (current === dropdown ? null : dropdown));
  }

  function clearAndClose() {
    onClear();
    setOpenDropdown(null);
  }

  return (
    <section className="relative z-[80] isolate mt-6 overflow-visible rounded-[1.5rem] border border-violet-100/70 bg-white/95 p-3 shadow-[0_18px_48px_rgba(76,29,149,.07)] backdrop-blur-2xl sm:rounded-[2rem] sm:p-4 sm:shadow-[0_22px_70px_rgba(76,29,149,.08)]">
      <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_9%_0%,rgba(167,139,250,.10)_0%,transparent_34%),radial-gradient(circle_at_96%_100%,rgba(245,158,11,.08)_0%,transparent_32%)]" />

      <div className="relative z-10">
        <div className="grid gap-3 lg:grid-cols-[minmax(320px,430px)_1fr] lg:items-center lg:[direction:rtl]">
          <label className="relative block">
            <Search className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onFocus={() => setOpenDropdown(null)}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="جستجو در دعوت‌ها"
              className="h-[54px] w-full rounded-[1.45rem] border border-slate-100 bg-white pr-12 pl-12 text-sm font-bold text-slate-700 outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-violet-100 hover:shadow-[0_12px_30px_rgba(124,58,237,.08)] focus:border-violet-300 focus:ring-4 focus:ring-violet-100/75"
            />
            {hasSearch ? (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                className="absolute left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-slate-100 text-slate-500 transition-all duration-200 hover:bg-violet-100 hover:text-violet-700 active:scale-95"
                aria-label="پاک کردن جستجو"
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2">
            {quickFilters.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  onQuickFilterChange(item);
                  setOpenDropdown(null);
                }}
                className={cn(
                  buttonMotion,
                  "h-10 rounded-2xl px-4 text-xs font-black ring-1 sm:text-sm",
                  quickFilter === item
                    ? "bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)] text-white shadow-[0_13px_25px_rgba(124,58,237,.24)] ring-violet-200 hover:shadow-[0_18px_36px_rgba(124,58,237,.28)]"
                    : "bg-white text-slate-500 ring-slate-100 hover:text-violet-700 hover:ring-violet-100 hover:shadow-[0_12px_28px_rgba(124,58,237,.10)]",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="relative z-[120] mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <FilterDropdownShell
            title="دسته‌بندی"
            value={category}
            isOpen={openDropdown === "category"}
            onToggle={() => toggleDropdown("category")}
          >
            {categories.map((item) => (
              <DropdownOption
                key={item}
                active={category === item}
                onClick={() => {
                  onCategoryChange(item);
                  setOpenDropdown(null);
                }}
              >
                {item}
              </DropdownOption>
            ))}
          </FilterDropdownShell>

          <FilterDropdownShell
            title="مرحله ساخت"
            value={stage}
            isOpen={openDropdown === "stage"}
            onToggle={() => toggleDropdown("stage")}
          >
            {buildStages.map((item) => (
              <DropdownOption
                key={item}
                active={stage === item}
                onClick={() => {
                  onStageChange(item);
                  setOpenDropdown(null);
                }}
              >
                {item}
              </DropdownOption>
            ))}
          </FilterDropdownShell>

          <FilterDropdownShell
            title="نوع هدیه"
            value={gift}
            isOpen={openDropdown === "gift"}
            onToggle={() => toggleDropdown("gift")}
          >
            {giftKinds.map((item) => (
              <DropdownOption
                key={item}
                active={gift === item}
                onClick={() => {
                  onGiftChange(item);
                  setOpenDropdown(null);
                }}
              >
                {item}
              </DropdownOption>
            ))}
          </FilterDropdownShell>

          <FilterDropdownShell
            title="مرتب‌سازی"
            value={selectedSort.label}
            isOpen={openDropdown === "sort"}
            onToggle={() => toggleDropdown("sort")}
          >
            {sortOptions.map((item) => (
              <DropdownOption
                key={item.value}
                active={sort === item.value}
                onClick={() => {
                  onSortChange(item.value);
                  setOpenDropdown(null);
                }}
              >
                {item.label}
              </DropdownOption>
            ))}
          </FilterDropdownShell>

          <button
            type="button"
            onClick={clearAndClose}
            disabled={!hasFilters}
            className={cn(
              "flex h-[56px] items-center justify-center gap-2 rounded-[1.45rem] px-4 text-sm font-black ring-1 transition-all duration-300",
              hasFilters
                ? cn(darkButtonMotion, "bg-slate-950 text-white ring-slate-950")
                : "cursor-not-allowed bg-slate-50 text-slate-400 ring-slate-100",
            )}
          >
            <X className={cn("h-4 w-4", iconMotion)} />
            پاک کردن
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs font-bold text-slate-400">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {hasFilters ? (
              <>
                <span className="shrink-0 text-[11px] font-black text-slate-400">
                  فیلتر فعال:
                </span>
                {quickFilter !== "همه" ? (
                  <ActiveFilterPill onRemove={() => onQuickFilterChange("همه")}>
                    {quickFilter}
                  </ActiveFilterPill>
                ) : null}
                {category !== "همه دسته‌بندی‌ها" ? (
                  <ActiveFilterPill
                    onRemove={() => onCategoryChange("همه دسته‌بندی‌ها")}
                  >
                    {category}
                  </ActiveFilterPill>
                ) : null}
                {stage !== "همه مرحله‌ها" ? (
                  <ActiveFilterPill
                    onRemove={() => onStageChange("همه مرحله‌ها")}
                  >
                    {stage}
                  </ActiveFilterPill>
                ) : null}
                {gift !== "همه هدیه‌ها" ? (
                  <ActiveFilterPill
                    onRemove={() => onGiftChange("همه هدیه‌ها")}
                  >
                    {gift}
                  </ActiveFilterPill>
                ) : null}
                {sort !== "suggested" ? (
                  <ActiveFilterPill onRemove={() => onSortChange("suggested")}>
                    {selectedSort.label}
                  </ActiveFilterPill>
                ) : null}
                {hasSearch ? (
                  <ActiveFilterPill onRemove={() => onSearchChange("")}>
                    جستجو: {search.trim()}
                  </ActiveFilterPill>
                ) : null}
              </>
            ) : (
              <span>
                فیلترها را انتخاب کن تا دعوت‌های مناسب‌تر نمایش داده شوند.
              </span>
            )}
          </div>
          <span>{toPersianDigits(visibleCount)} دعوت پیدا شد.</span>
        </div>
      </div>
    </section>
  );
}

function FilterDropdownShell({
  title,
  value,
  isOpen,
  onToggle,
  children,
}: {
  title: string;
  value: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-visible",
        isOpen ? "z-[360]" : "z-[60]",
      )}
    >
      <button
        type="button"
        data-filter-dropdown-trigger="true"
        onClick={onToggle}
        className={cn(
          "group flex h-[56px] w-full items-center justify-between gap-3 rounded-[1.45rem] border bg-white px-4 text-right transition-all duration-200 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100",
          isOpen
            ? "border-violet-300 text-violet-700 shadow-[0_18px_42px_rgba(124,58,237,.14)] ring-4 ring-violet-100/70"
            : "border-slate-100 text-slate-700 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/45 hover:shadow-[0_14px_34px_rgba(124,58,237,.09)]",
        )}
      >
        <div className="min-w-0">
          <span className="block text-[11px] font-black text-slate-400">
            {title}
          </span>
          <span className="mt-0.5 block truncate text-sm font-black">
            {value}
          </span>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
            isOpen
              ? "rotate-180 text-violet-500"
              : "group-hover:text-violet-500",
          )}
        />
      </button>

      {isOpen ? (
        <div
          data-filter-dropdown-panel="true"
          className="filter-dropdown-panel absolute inset-x-0 top-[calc(100%+10px)] z-[500] max-h-[330px] space-y-2 overflow-y-auto rounded-[1.45rem] border border-slate-200 bg-white p-2.5 shadow-[0_26px_70px_rgba(76,29,149,.18)]"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function DropdownOption({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-11 w-full items-center justify-between rounded-2xl px-3 text-sm font-black transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_25px_rgba(109,40,217,.10)] active:scale-[0.99]",
        active
          ? "bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)] text-white shadow-[0_12px_28px_rgba(124,58,237,.18)]"
          : "bg-slate-50/70 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
      )}
    >
      <span>{children}</span>
      <span
        className={cn(
          "h-2.5 w-2.5 rounded-full ring-2",
          active ? "bg-white ring-white/35" : "bg-slate-200 ring-transparent",
        )}
      />
    </button>
  );
}

function ActiveFilterPill({
  children,
  onRemove,
}: {
  children: ReactNode;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      className="inline-flex h-8 shrink-0 items-center gap-2 rounded-xl bg-violet-100/75 px-3 text-xs font-black text-violet-700 transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-200/80 active:scale-95"
    >
      <X className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

function FeaturedInvitation({
  invitation,
  isSupported,
  onSupport,
}: {
  invitation: Invitation;
  isSupported: boolean;
  onSupport: (id: number) => void;
}) {
  const progress = percentOf(invitation);

  return (
    <section className="mt-6 overflow-hidden rounded-[2rem] border border-amber-200 bg-white shadow-[0_22px_70px_rgba(245,158,11,.10)]">
      <div className="grid gap-0 lg:grid-cols-[1fr_.95fr_.86fr] lg:[direction:ltr]">
        <div
          dir="rtl"
          className="relative order-2 min-h-[220px] overflow-hidden bg-violet-50 sm:min-h-[250px] lg:order-1 lg:min-h-[282px]"
        >
          <ImageWithFallback
            src={bannerAssets.featured || invitation.image}
            alt={invitation.title}
            className="object-cover"
            fallback={<Artwork tone="shop" featured />}
          />
          <span className="absolute right-5 top-4 rounded-full bg-amber-100 px-4 py-1.5 text-xs font-black text-amber-700 shadow-sm">
            پیشنهادی
          </span>
        </div>

        <div
          dir="rtl"
          className="order-1 flex flex-col justify-center border-b border-slate-100 p-5 text-right lg:order-2 lg:border-x lg:border-y-0 lg:p-7"
        >
          <div className="flex flex-wrap items-center gap-2">
            <Badge label={invitation.stage} />
            <Badge label={invitation.category} />
            <Badge label={invitation.gift} />
          </div>
          <h2 className="mt-4 text-2xl font-black tracking-[-0.04em] text-[#151126] sm:text-3xl">
            ابزار مدیریت سفارش اینستاگرام
          </h2>
          <p className="mt-3 max-w-xl text-sm font-semibold leading-7 text-slate-500">
            پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های
            اینستاگرامی.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <Avatar text="ع" />
            <div>
              <p className="text-sm font-black text-slate-800">علی رضایی</p>
              <p className="text-xs font-bold text-slate-400">صاحب فروشگاه</p>
            </div>
          </div>
          <div className="mt-5 inline-flex w-fit items-center rounded-2xl bg-amber-50 px-4 py-2 text-xs font-black text-amber-700 ring-1 ring-amber-100">
            هدیه همراهی: ٪۴۰ تخفیف هنگام عرضه
          </div>
        </div>

        <div dir="rtl" className="order-3 flex flex-col justify-center p-5 lg:p-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-black text-amber-600">
              <Sparkles className="h-5 w-5 fill-amber-400 text-amber-400" />
              پیشنهاد امروز
            </span>
            <span className="text-sm font-black text-violet-700">
              {toPersianDigits(progress)}٪
            </span>
          </div>
          <ProgressBar progress={progress} large />
          <div className="mt-5 grid grid-cols-2 gap-4 border-b border-slate-100 pb-5">
            <AmountBox label="هدف" value={formatToman(invitation.goal)} />
            <AmountBox
              label="جمع‌آوری‌شده"
              value={formatToman(invitation.collected)}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 border-b border-slate-100 py-4 text-center">
            <MiniMetric label="روز مانده" value={invitation.daysLeft} />
            <MiniMetric label="همراه" value={invitation.companions} />
            <MiniMetric label="مرحله" value="دمو" />
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-[.85fr_1.15fr]">
            <Link
              href="#"
              className={cn(
                secondaryButtonMotion,
                "inline-flex h-12 items-center justify-center rounded-2xl border border-slate-100 bg-white px-4 text-sm font-black text-slate-500",
              )}
            >
              دیدن جزئیات
            </Link>
            <button
              type="button"
              onClick={() => onSupport(invitation.id)}
              className={cn(
                primaryButtonMotion,
                "inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-black text-white shadow-[0_16px_32px_rgba(124,58,237,.25)]",
                isSupported
                  ? "bg-slate-950"
                  : "bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)]",
              )}
            >
              <Users className={cn("h-4 w-4", iconMotion)} />
              {isSupported ? "همراه شدی" : "همراه ایده شو"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function InvitationCard({
  invitation,
  isSupported,
  isSaved,
  onSupport,
  onSave,
}: {
  invitation: Invitation;
  isSupported: boolean;
  isSaved: boolean;
  onSupport: (id: number) => void;
  onSave: (id: number) => void;
}) {
  const progress = percentOf(invitation);

  return (
    <article className="group/card flex min-h-full flex-col overflow-hidden rounded-[2rem] border border-violet-100/70 bg-white shadow-[0_20px_60px_rgba(76,29,149,.075)] transition-all duration-300 hover:-translate-y-1.5 hover:border-violet-200 hover:shadow-[0_34px_90px_rgba(76,29,149,.16)]">
      <div className="relative h-[178px] overflow-hidden bg-violet-50 sm:h-[186px]">
        <ImageWithFallback
          src={invitation.image}
          alt={invitation.title}
          className="object-cover transition-transform duration-500 ease-out group-hover/card:scale-[1.04]"
          fallback={<Artwork tone={invitation.tone} />}
        />

        <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-3.5">
          <div className="flex max-w-[78%] flex-wrap items-center gap-2">
            {invitation.badges.slice(0, 2).map((badge) => (
              <span
                key={badge}
                className={cn(
                  "rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-black ring-1 backdrop-blur-md shadow-[0_10px_24px_rgba(76,29,149,.08)]",
                  badgeClasses(badge),
                )}
              >
                {badge}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onSave(invitation.id)}
            aria-label="ذخیره دعوت"
            className={cn(
              iconButtonMotion,
              "grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/80 bg-white/95 shadow-[0_14px_32px_rgba(76,29,149,.12)] backdrop-blur-md",
              isSaved
                ? "text-violet-700"
                : "text-slate-400 hover:text-violet-700",
            )}
          >
            <Bookmark
              className={cn(
                "h-5 w-5 transition-transform duration-300 group-hover/button:scale-110",
                isSaved && "fill-current",
              )}
            />
          </button>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white/50 to-transparent" />
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge label={invitation.category} />
          <Badge label={invitation.stage} />
        </div>

        <h3 className="mt-4 line-clamp-1 text-xl font-black leading-8 tracking-[-0.04em] text-[#151126]">
          {invitation.title}
        </h3>
        <p className="mt-1 line-clamp-1 text-sm font-extrabold text-slate-400">
          {invitation.subtitle}
        </p>
        <p className="mt-3 line-clamp-2 min-h-[3.35rem] text-sm font-semibold leading-7 text-slate-500">
          {invitation.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-[1.35rem] border border-slate-100 bg-slate-50/80 px-3.5 py-3 shadow-[0_12px_32px_rgba(15,23,42,.03)]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-black text-slate-800">
                {invitation.maker}
              </p>
              {invitation.verified ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs font-bold text-slate-400">
              {invitation.makerRole}
            </p>
          </div>
          <Avatar text={invitation.avatar} />
        </div>

        <div className="mt-4">
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <span className="text-xs font-black text-slate-400">
              پیشرفت همراهی
            </span>
            <span className="text-lg font-black tracking-[-0.03em] text-violet-700">
              {toPersianDigits(progress)}٪
            </span>
          </div>
          <ProgressBar progress={progress} large />
          <div className="mt-2 flex items-center justify-between text-[11px] font-black text-slate-400">
            <span>{formatCompactToman(invitation.collected)} جمع شده</span>
            <span>هدف {formatCompactToman(invitation.goal)}</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <CardMetricBox label="روز" value={invitation.daysLeft} />
          <CardMetricBox label="همراه" value={invitation.companions} />
          <CardMetricBox
            label="جمع"
            value={formatCompactToman(invitation.collected)}
          />
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 rounded-[1.35rem] bg-violet-50 px-3 py-3 text-sm font-black text-violet-700 ring-1 ring-violet-100/80">
          <Gift className="h-4 w-4" />
          <span>هدیه: {invitation.gift}</span>
        </div>

        <div className="mt-auto grid grid-cols-[.85fr_1.15fr] gap-2.5 pt-4">
          <Link
            href="#"
            className={cn(
              secondaryButtonMotion,
              "inline-flex h-12 items-center justify-center rounded-[1.25rem] border border-slate-100 bg-white px-3 text-sm font-black text-slate-500",
            )}
          >
            جزئیات
          </Link>
          <button
            type="button"
            onClick={() => onSupport(invitation.id)}
            className={cn(
              primaryButtonMotion,
              "inline-flex h-12 items-center justify-center gap-2 rounded-[1.25rem] px-3 text-sm font-black text-white shadow-[0_16px_34px_rgba(124,58,237,.24)]",
              isSupported
                ? "bg-slate-950"
                : "bg-[linear-gradient(135deg,#7C3AED,#8B5CF6)]",
            )}
          >
            <Users className={cn("h-5 w-5", iconMotion)} />
            {isSupported ? "همراه شدی" : "همراه شو"}
          </button>
        </div>
      </div>
    </article>
  );
}

function CardMetricBox({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-[1.25rem] border border-slate-100 bg-slate-50/80 px-2 py-3 text-center shadow-[0_10px_28px_rgba(15,23,42,.025)]">
      <p className="truncate text-sm font-black tracking-[-0.02em] text-slate-800">
        {toPersianDigits(value)}
      </p>
      <p className="mt-1 text-[11px] font-extrabold text-slate-400">{label}</p>
    </div>
  );
}

function Artwork({ tone, featured }: { tone: ArtTone; featured?: boolean }) {
  const config = getArtworkConfig(tone);
  const Icon = config.icon;

  return (
    <div className={cn("absolute inset-0 overflow-hidden", config.background)}>
      <div className="absolute inset-x-8 bottom-4 h-16 rounded-[50%] bg-white/60 blur-2xl" />
      <div
        className={cn(
          "absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[1.6rem] text-white shadow-[0_24px_45px_rgba(76,29,149,.18)]",
          config.iconBg,
          featured ? "h-36 w-44" : "h-24 w-28",
        )}
      >
        <Icon className={featured ? "h-16 w-16" : "h-11 w-11"} />
      </div>
      <div className="absolute right-[11%] top-[18%] h-2.5 w-2.5 rounded-full bg-violet-400" />
      <div className="absolute left-[15%] top-[16%] h-3 w-3 rotate-45 rounded bg-white/80" />
      <div className="absolute bottom-[22%] right-[20%] h-3 w-3 rotate-45 rounded bg-amber-300/90" />
      <div className="absolute left-[18%] bottom-[15%] h-2 w-2 rounded-full bg-violet-300" />
      {featured ? (
        <div className="absolute left-[14%] top-[25%] w-48 rounded-[1.5rem] border border-white/70 bg-white/70 p-4 shadow-xl backdrop-blur">
          <span className="block h-3 w-4/5 rounded-full bg-violet-200" />
          <span className="mt-3 block h-3 w-3/5 rounded-full bg-white" />
          <span className="mt-3 block h-2.5 w-5/6 rounded-full bg-violet-100" />
        </div>
      ) : null}
    </div>
  );
}

function getArtworkConfig(tone: ArtTone): {
  background: string;
  iconBg: string;
  icon: LucideIcon;
} {
  switch (tone) {
    case "shop":
      return {
        background:
          "bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_45%,#FFF7ED_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#7C3AED,#A78BFA)]",
        icon: ShoppingBag,
      };
    case "education":
      return {
        background:
          "bg-[linear-gradient(135deg,#ECFDF5_0%,#D1FAE5_45%,#FFF7ED_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#F59E0B,#FDBA74)]",
        icon: GraduationCap,
      };
    case "travel":
      return {
        background:
          "bg-[linear-gradient(135deg,#EFF6FF_0%,#BFDBFE_46%,#F5F3FF_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#2563EB,#60A5FA)]",
        icon: Car,
      };
    case "city":
      return {
        background:
          "bg-[linear-gradient(135deg,#ECFDF5_0%,#BBF7D0_48%,#F0FDFA_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#10B981,#34D399)]",
        icon: MapPin,
      };
    case "code":
      return {
        background:
          "bg-[linear-gradient(135deg,#EEF2FF_0%,#C7D2FE_46%,#F5F3FF_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#4F46E5,#8B5CF6)]",
        icon: Code2,
      };
    case "price":
      return {
        background:
          "bg-[linear-gradient(135deg,#ECFDF5_0%,#CCFBF1_46%,#F5F3FF_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#14B8A6,#7C3AED)]",
        icon: BarChart3,
      };
    case "booking":
      return {
        background:
          "bg-[linear-gradient(135deg,#FFF1F2_0%,#FBCFE8_46%,#F5F3FF_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#EC4899,#FB7185)]",
        icon: CalendarDays,
      };
    case "plant":
      return {
        background:
          "bg-[linear-gradient(135deg,#F5F3FF_0%,#DDD6FE_48%,#ECFDF5_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#7C3AED,#34D399)]",
        icon: Leaf,
      };
    default:
      return {
        background:
          "bg-[linear-gradient(135deg,#F5F3FF_0%,#EDE9FE_48%,#FFFFFF_100%)]",
        iconBg: "bg-[linear-gradient(135deg,#7C3AED,#A855F7)]",
        icon: Box,
      };
  }
}

function ImageWithFallback({
  src,
  alt,
  className,
  fallback,
  priority,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallback: ReactNode;
  priority?: boolean;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) return <>{fallback}</>;

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(min-width: 1280px) 560px, (min-width: 768px) 50vw, 100vw"
      className={className}
      onError={() => setHasError(true)}
      priority={priority}
    />
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-3 py-1 text-[11px] font-black ring-1",
        badgeClasses(label),
      )}
    >
      {label}
    </span>
  );
}

function Avatar({ text, size = "md" }: { text: string; size?: "sm" | "md" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-2 border-white bg-[linear-gradient(135deg,#F5F3FF,#EDE9FE)] font-black text-violet-700 shadow-sm",
        size === "sm" ? "h-8 w-8 text-xs" : "h-11 w-11 text-sm",
      )}
    >
      {text}
    </span>
  );
}

function ProgressBar({
  progress,
  large,
}: {
  progress: number;
  large?: boolean;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-full bg-violet-100",
        large ? "h-3" : "h-2.5",
      )}
    >
      <div
        className="h-full rounded-full bg-[linear-gradient(90deg,#7C3AED,#8B5CF6,#A855F7)]"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

function AmountBox({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-black text-slate-400">{label}</p>
      <p className="mt-2 text-base font-black tracking-[-0.02em] text-slate-800">
        {value}
      </p>
    </div>
  );
}

function MiniMetric({
  label,
  value,
  suffix,
  compact,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  compact?: boolean;
}) {
  return (
    <div>
      <p
        className={cn(
          "font-black text-slate-700",
          compact ? "text-xs" : "text-sm",
        )}
      >
        {toPersianDigits(value)}
        {suffix ? ` ${suffix}` : ""}
      </p>
      <p className="mt-1 text-[11px] font-bold text-slate-400">{label}</p>
    </div>
  );
}

function InvitationPaginationControls({
  currentPage,
  totalPages,
  itemsPerPage,
  totalItems,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  if (totalPages <= 1) {
    return (
      <div className="mt-5 flex justify-center">
        <span className="rounded-2xl border border-slate-200/75 bg-white px-4 py-2 text-sm font-black text-slate-400 shadow-[0_12px_34px_rgba(15,23,42,0.04)]">
          همه {toPersianDigits(totalItems)} دعوت در همین صفحه نمایش داده شده‌اند.
        </span>
      </div>
    );
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);

  return (
    <nav
      aria-label="صفحه‌بندی دعوت‌های همراهی"
      className="mt-6 flex flex-col items-center justify-between gap-3 rounded-[1.35rem] border border-violet-100/80 bg-white/92 p-3 shadow-[0_16px_50px_rgba(76,29,149,0.06)] sm:rounded-[1.7rem] md:flex-row"
    >
      <div className="text-center text-xs font-black text-slate-500 sm:text-sm md:text-right">
        نمایش{" "}
        <span className="text-violet-700">
          {toPersianDigits(startItem)} تا {toPersianDigits(endItem)}
        </span>{" "}
        از {toPersianDigits(totalItems)} دعوت
      </div>

      <div className="flex w-full flex-wrap items-center justify-center gap-2 md:w-auto" dir="rtl">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="group flex h-10 min-w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-white"
        >
          قبلی
        </button>

        {pages.map((page) => {
          const isActive = page === currentPage;

          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              className={cn(
                "flex h-10 min-w-10 items-center justify-center rounded-2xl px-3 text-sm font-black transition-all duration-300 hover:-translate-y-0.5 active:scale-95",
                isActive
                  ? "bg-violet-700 text-white shadow-[0_12px_26px_rgba(109,40,217,.25)]"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
              )}
            >
              {toPersianDigits(page)}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="group flex h-10 min-w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:bg-white"
        >
          بعدی
        </button>
      </div>
    </nav>
  );
}


function TrustSection() {
  const items: {
    title: string;
    description: string;
    icon: LucideIcon;
    tone: string;
  }[] = [
    {
      title: "سازنده بررسی‌شده",
      description: "تیم و نمونه‌کار قبل از انتشار بررسی می‌شود.",
      icon: CheckCircle2,
      tone: "bg-violet-50 text-violet-700",
    },
    {
      title: "هدیه همراهی مشخص",
      description: "هدیه شما قبل از همراهی کاملا مشخص است.",
      icon: Gift,
      tone: "bg-orange-50 text-orange-500",
    },
    {
      title: "شفافیت مالی",
      description: "مسیر ساخت و گزارش‌ها روشن و قابل پیگیری‌اند.",
      icon: BarChart3,
      tone: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <section className="mt-8 grid gap-4 rounded-[2rem] border border-violet-100 bg-white/90 p-4 shadow-[0_18px_55px_rgba(76,29,149,.055)] lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
      <div className="flex flex-col justify-center rounded-[1.55rem] bg-violet-50/70 p-5 text-right">
        <h2 className="text-2xl font-black tracking-[-0.04em] text-[#151126]">
          همراهی در رواج سرمایه‌گذاری نیست
        </h2>
        <p className="mt-3 text-sm font-semibold leading-7 text-slate-500">
          تو در برابر همراهی، یک هدیه مشخص می‌گیری و شرایط تحویل، تأخیر و بازگشت
          وجه قبل از همراهی روشن نوشته می‌شود.
        </p>
      </div>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="rounded-[1.55rem] border border-slate-100 bg-white p-5 text-right"
          >
            <span
              className={cn(
                "grid h-12 w-12 place-items-center rounded-2xl",
                item.tone,
              )}
            >
              <Icon className="h-6 w-6" />
            </span>
            <h3 className="mt-4 text-base font-black text-slate-800">
              {item.title}
            </h3>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">
              {item.description}
            </p>
          </div>
        );
      })}
    </section>
  );
}

function HowItWorks() {
  const steps: {
    number: number;
    title: string;
    description: string;
    icon: LucideIcon;
  }[] = [
    {
      number: 1,
      title: "ایده را ببین",
      description: "دعوت‌ها را مرور کن و ببین کدام ایده به تو نزدیک‌تر است.",
      icon: Search,
    },
    {
      number: 2,
      title: "هدیه را انتخاب کن",
      description: "هدیه همراهی را ببین و مقدار حمایتت را مشخص کن.",
      icon: Gift,
    },
    {
      number: 3,
      title: "مسیر ساخت را دنبال کن",
      description: "گزارش‌ها، پیشرفت و پیام‌های سازنده را دنبال کن.",
      icon: PackageCheck,
    },
  ];

  return (
    <section className="mt-10">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">
            <Sparkles className="h-5 w-5" />
          </span>
          <h2 className="text-2xl font-black tracking-[-0.04em] text-[#151126] sm:text-3xl">
            چطور همراه شویم؟
          </h2>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div
              key={step.number}
              className="relative overflow-hidden rounded-[1.75rem] border border-slate-100 bg-white p-5 shadow-[0_18px_55px_rgba(76,29,149,.055)]"
            >
              <span className="absolute left-5 top-5 grid h-11 w-11 place-items-center rounded-2xl bg-[linear-gradient(135deg,#7C3AED,#9F67FF)] text-lg font-black text-white">
                {toPersianDigits(step.number)}
              </span>
              <span className="grid h-16 w-16 place-items-center rounded-[1.4rem] bg-violet-50 text-violet-700">
                <Icon className="h-8 w-8" />
              </span>
              <h3 className="mt-4 text-xl font-black text-[#151126]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">
                {step.description}
              </p>
              {step.number < 3 ? (
                <ArrowLeft className="absolute -left-5 top-1/2 hidden h-7 w-7 text-violet-200 lg:block" />
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CtaBanner() {
  return (
    <section
      id="submit"
      className="relative mt-10 overflow-hidden rounded-[2rem] bg-[linear-gradient(135deg,#7C3AED_0%,#8B5CF6_52%,#5522B6_100%)] px-5 py-6 text-white shadow-[0_24px_60px_rgba(124,58,237,.22)] sm:rounded-[2.35rem] sm:px-7 md:px-8 lg:px-9"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_18%,rgba(255,255,255,.16),transparent_24%),radial-gradient(circle_at_28%_70%,rgba(255,255,255,.12),transparent_30%)]" />

      <div className="relative grid items-center gap-6 md:grid-cols-[260px_minmax(0,1fr)] md:[direction:ltr] lg:grid-cols-[310px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <div
          dir="rtl"
          className="relative order-2 mx-auto h-[150px] w-full max-w-[260px] md:order-1 md:mx-0 md:h-[190px] md:max-w-none lg:h-[210px] xl:h-[230px]"
        >
          <ImageWithFallback
            src={bannerAssets.ctaSection}
            alt="تصویر تزئینی ثبت ایده"
            className="object-contain object-center drop-shadow-[0_22px_34px_rgba(45,16,105,.2)] md:object-left"
            fallback={<CtaSectionImageFallback />}
          />
        </div>

        <div
          dir="rtl"
          className="order-1 w-full text-center md:order-2 md:text-right"
        >
          <h2 className="mx-auto max-w-[720px] text-[clamp(1.65rem,4.2vw,2.9rem)] font-black leading-[1.22] tracking-[-0.045em] text-white md:mx-0 md:text-[clamp(2rem,3.6vw,3.05rem)]">
            ایده‌ای داری که می‌تواند محصول شود؟
          </h2>
          <p className="mx-auto mt-3 max-w-[670px] text-sm font-extrabold leading-7 text-white/82 sm:text-[15px] md:mx-0 lg:text-base xl:text-[17px] xl:leading-8">
            نمونه، توضیح، تصویر محصول و هدیه‌های همراهی را ثبت کن تا اولین همراه‌ها
            به ساخت محصولت کمک کنند.
          </p>
          <div className="mx-auto mt-5 grid max-w-[520px] gap-3 sm:grid-cols-2 md:mx-0 md:mt-6">
            <Link
              href="#"
              className={cn(
                buttonMotion,
                "inline-flex h-[46px] items-center justify-center gap-2 rounded-[1.15rem] bg-white px-6 text-sm font-black text-violet-700 shadow-[0_16px_36px_rgba(0,0,0,.14)] hover:shadow-[0_22px_48px_rgba(0,0,0,.2)] focus-visible:ring-white/30 sm:h-[50px]",
              )}
            >
              ثبت ایده
              <Plus className={cn("h-4 w-4", iconMotion)} />
            </Link>
            <Link
              href="#"
              className={cn(
                buttonMotion,
                "inline-flex h-[46px] items-center justify-center gap-2 rounded-[1.15rem] border border-white/25 bg-white/10 px-6 text-sm font-black text-white backdrop-blur-xl hover:border-white/45 hover:bg-white/20 focus-visible:ring-white/30 sm:h-[50px]",
              )}
            >
              راهنمای سازنده‌ها
              <ArrowLeft className={cn("h-4 w-4", arrowMotion)} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function CtaSectionImageFallback() {
  return (
    <div className="absolute inset-0 overflow-visible">
      <div className="absolute left-[10%] top-1/2 grid h-28 w-28 -translate-y-1/2 place-items-center rounded-[2rem] bg-white/18 text-white shadow-[0_30px_70px_rgba(45,16,105,.24)] backdrop-blur-xl">
        <ShoppingBag className="h-12 w-12" />
      </div>
      <div className="absolute right-[24%] top-[18%] grid h-20 w-20 rotate-[-8deg] place-items-center rounded-full bg-yellow-300 text-violet-900 shadow-[0_20px_45px_rgba(250,204,21,.26)]">
        <Truck className="h-9 w-9" />
      </div>
      <Rocket className="absolute bottom-[14%] right-[15%] h-28 w-28 rotate-12 text-white/55 drop-shadow-2xl" />
    </div>
  );
}

function CtaBannerFallbackContent() {
  return (
    <div className="relative grid min-h-[210px] items-center gap-6 p-5 sm:p-7 lg:grid-cols-[.7fr_1.3fr] lg:[direction:ltr]">
      <div
        dir="rtl"
        className="relative min-h-[190px] overflow-hidden rounded-[1.7rem] border border-white/20 bg-white/10"
      >
        <ImageWithFallback
          src={bannerAssets.cta}
          alt="تصویر بنر ثبت ایده"
          className="object-contain p-4 drop-shadow-2xl"
          fallback={<CtaFallback />}
        />
      </div>
      <div dir="rtl" className="text-right">
        <h2 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">
          ایده‌ای داری که می‌تواند محصول شود؟
        </h2>
        <p className="mt-3 max-w-2xl text-sm font-bold leading-7 text-white/75">
          نمونه، توضیح، تصویر محصول و هدیه‌های همراهی را ثبت کن تا اولین همراه‌ها
          به ساخت محصولت کمک کنند.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="#"
            className={cn(
              buttonMotion,
              "inline-flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-white px-6 text-sm font-black text-violet-700 shadow-[0_20px_45px_rgba(0,0,0,.12)] hover:shadow-[0_24px_52px_rgba(0,0,0,.18)] focus-visible:ring-white/30",
            )}
          >
            ثبت ایده
            <Plus className={cn("h-4 w-4", iconMotion)} />
          </Link>
          <Link
            href="#"
            className={cn(
              buttonMotion,
              "inline-flex h-[52px] items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-6 text-sm font-black text-white backdrop-blur hover:border-white/40 hover:bg-white/20 focus-visible:ring-white/30",
            )}
          >
            راهنمای سازنده‌ها
            <ArrowLeft className={cn("h-4 w-4", arrowMotion)} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function CtaFallback() {
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,.28),transparent_23%),radial-gradient(circle_at_82%_82%,rgba(255,255,255,.18),transparent_28%)]" />
      <div className="absolute bottom-6 right-10 grid h-24 w-24 rotate-[-8deg] place-items-center rounded-[1.5rem] bg-white/20 text-white shadow-2xl backdrop-blur">
        <ShoppingBag className="h-11 w-11" />
      </div>
      <div className="absolute bottom-9 left-12 grid h-20 w-20 place-items-center rounded-full bg-amber-300 text-violet-900 shadow-2xl">
        <Truck className="h-9 w-9" />
      </div>
      <span className="absolute right-[46%] top-[24%] h-3 w-3 rounded-full bg-white/70" />
      <span className="absolute left-[30%] bottom-[18%] h-4 w-4 rotate-45 rounded-[5px] bg-white/50" />
    </div>
  );
}

function EmptyState({ onClear }: { onClear: () => void }) {
  return (
    <div className="mt-6 rounded-[2rem] border border-dashed border-violet-200 bg-white p-8 text-center shadow-[0_18px_60px_rgba(76,29,149,.05)]">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-violet-50 text-violet-700">
        <Search className="h-8 w-8" />
      </span>
      <h3 className="mt-4 text-xl font-black text-[#151126]">
        دعوتی با این فیلترها پیدا نشد
      </h3>
      <p className="mt-2 text-sm font-semibold text-slate-500">
        فیلترها را پاک کن یا عبارت جستجو را تغییر بده.
      </p>
      <button
        type="button"
        onClick={onClear}
        className={cn(
          primaryButtonMotion,
          "mt-5 inline-flex h-12 items-center justify-center rounded-2xl bg-violet-600 px-6 text-sm font-black text-white",
        )}
      >
        پاک کردن فیلترها
      </button>
    </div>
  );
}
