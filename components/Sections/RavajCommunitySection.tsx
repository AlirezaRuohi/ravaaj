"use client";

import Image from "next/image";
import Link from "next/link";
import type { ElementType } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Bookmark,
  Heart,
  MessageCircle,
  Quote,
  Rocket,
  Send,
  Sparkles,
  TrendingUp,
  UsersRound,
} from "lucide-react";

type Accent = "violet" | "emerald" | "amber" | "blue";

type Review = {
  name: string;
  role: string;
  profileHref: string;
  productHref: string;
  text: string;
  initials: string;
  avatarSrc: string;
  avatarAlt: string;
  avatarClassName: string;
  metricIcon: ElementType;
  metricValue: string;
  metricLabel: string;
  metricAccent: Accent;
  likes: string;
  comments: string;
};

type Stat = {
  icon: ElementType;
  value: string;
  label: string;
  accent: Accent;
};

const SECTION_TITLE_ID = "ravaj-community-title";
const SECTION_DESCRIPTION_ID = "ravaj-community-description";
const REVIEWS_LIST_NAME = "نظرهای کاربران و سازنده‌های رواج";

const reviews: Review[] = [
  {
    name: "نگار حسینی",
    role: "کاوشگر محصول",
    profileHref: "/users/negar-hosseini",
    productHref: "/products",
    text: "برای پیدا کردن ابزارها و اپلیکیشن‌های تازه، رواج خیلی سریع‌تر از شبکه‌های اجتماعی من را به گزینه‌های خوب می‌رساند.",
    initials: "ن",
    avatarSrc: "/avatars/weekly-discovery/negar-hosseini.webp",
    avatarAlt: "آواتار نگار حسینی، کاوشگر محصول در رواج",
    avatarClassName: "from-rose-200 via-pink-100 to-violet-200",
    metricIcon: Bookmark,
    metricValue: "۱۲",
    metricLabel: "محصول ذخیره‌شده",
    metricAccent: "amber",
    likes: "۱۴",
    comments: "۳",
  },
  {
    name: "علی رضایی",
    role: "سازنده Taskino",
    profileHref: "/users/ali-rezaei",
    productHref: "/products/taskino",
    text: "رواج فقط جای معرفی محصول نیست؛ کاربرهایی که اینجا محصول را می‌بینند واقعاً کنجکاوند و بازخورد می‌دهند.",
    initials: "ع",
    avatarSrc: "/avatars/weekly-discovery/ali-rezaei.webp",
    avatarAlt: "آواتار علی رضایی، سازنده محصول در رواج",
    avatarClassName: "from-sky-200 via-blue-100 to-violet-200",
    metricIcon: UsersRound,
    metricValue: "۸۵",
    metricLabel: "رأی اولیه از کاربران",
    metricAccent: "emerald",
    likes: "۱۸",
    comments: "۵",
  },
  {
    name: "سارا محمدی",
    role: "سازنده FitNote",
    profileHref: "/users/sara-mohammadi",
    productHref: "/products/fitnote",
    text: "محصولم را در رواج معرفی کردم و همان روز اول چند بازخورد واقعی از کاربران گرفتم؛ همین کمک کرد نسخه بعدی دقیق‌تر شود.",
    initials: "س",
    avatarSrc: "/avatars/weekly-discovery/sara-mohammadi.webp",
    avatarAlt: "آواتار سارا محمدی، سازنده محصول در رواج",
    avatarClassName: "from-orange-100 via-rose-100 to-violet-200",
    metricIcon: TrendingUp,
    metricValue: "۳۲۰",
    metricLabel: "بازدید در روز اول",
    metricAccent: "violet",
    likes: "۲۴",
    comments: "۸",
  },
];

const stats: Stat[] = [
  {
    icon: TrendingUp,
    value: "+۹۹",
    label: "عضو جدید امروز",
    accent: "emerald",
  },
  {
    icon: Rocket,
    value: "۳,۲۱۰",
    label: "محصول معرفی‌شده",
    accent: "blue",
  },
  {
    icon: Heart,
    value: "۲۴,۴۸۰",
    label: "رأی و نظر ثبت‌شده",
    accent: "amber",
  },
  {
    icon: UsersRound,
    value: "۱۲,۹۰۰",
    label: "عضو فعال",
    accent: "violet",
  },
];

const members = [
  {
    initials: "س",
    avatarSrc: "/avatars/weekly-discovery/sara-mohammadi.webp",
    avatarAlt: "آواتار عضو جامعه رواج",
    className: "from-rose-200 to-violet-200",
  },
  {
    initials: "ع",
    avatarSrc: "/avatars/weekly-discovery/ali-rezaei.webp",
    avatarAlt: "آواتار عضو جامعه رواج",
    className: "from-sky-200 to-blue-200",
  },
  {
    initials: "ن",
    avatarSrc: "/avatars/weekly-discovery/ahmad-rahime.webp",
    avatarAlt: "آواتار عضو جامعه رواج",
    className: "from-pink-200 to-orange-100",
  },
  {
    initials: "م",
    avatarSrc: "/avatars/weekly-discovery/negar-hosseini.webp",
    avatarAlt: "آواتار عضو جامعه رواج",
    className: "from-emerald-100 to-sky-200",
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajCommunitySection() {
  // نظرها و social proof نباید نمایشی باشند. تا وقتی منبع واقعی نظر کاربران اضافه نشود، این سکشن مخفی می‌ماند.
  return null;

  return (
    <section
      id="ravaj-community"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-hidden bg-[#fbfbff] px-3 py-7 sm:px-5 sm:py-10 md:px-6 lg:px-8 xl:py-12"
    >
      <meta itemProp="name" content="جامعه رواج" />
      <meta
        itemProp="description"
        content="بخشی از لندینگ رواج برای نمایش جامعه کاربران، سازنده‌ها، نظرهای واقعی، آمار مشارکت و دعوت به عضویت در جامعه رواج."
      />
      <meta itemProp="mainEntity" content={REVIEWS_LIST_NAME} />

      <div className="mx-auto w-full max-w-[1900px] rounded-[26px] border border-violet-100 bg-white/90 p-3 shadow-[0_20px_60px_rgba(43,31,93,0.07)] backdrop-blur sm:rounded-[34px] sm:p-5 lg:p-6">
        <header className="sr-only">
          <h2 id={SECTION_TITLE_ID} itemProp="headline">
            جامعه رواج؛ نظر کاربران و سازنده‌ها
          </h2>
          <p id={SECTION_DESCRIPTION_ID} itemProp="description">
            کاربران و سازنده‌ها در رواج محصول‌های تازه را کشف می‌کنند، بازخورد می‌دهند، همراه می‌شوند و تجربه واقعی خود را با جامعه به اشتراک می‌گذارند.
          </p>
        </header>
        <div className="grid gap-5 xl:grid-cols-[0.92fr_1.08fr] xl:items-start">
          <CommunityPanel />
          <ReviewsPanel />
        </div>
      </div>
    </section>
  );
}

function CommunityPanel() {
  return (
    <article className="relative overflow-hidden rounded-[24px] border border-violet-200 bg-[linear-gradient(135deg,#fbf8ff_0%,#f4eaff_54%,#fff_100%)] p-3 text-center shadow-[0_18px_54px_rgba(109,40,217,0.11)] sm:rounded-[30px] sm:p-5 lg:p-6">
      <style>{`
        @keyframes communityCoreFloat {
          0%, 100% { transform: translate(-50%, -50%) rotate(-8deg) translateY(0) scale(1); }
          50% { transform: translate(-50%, -50%) rotate(-3deg) translateY(-8px) scale(1.035); }
        }

        @keyframes communityAvatarFloat {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-9px) scale(1.04); }
        }

        @keyframes communityOrbitDrift {
          0% { transform: rotate(0deg) scale(1); opacity: .58; }
          50% { transform: rotate(8deg) scale(1.04); opacity: .85; }
          100% { transform: rotate(0deg) scale(1); opacity: .58; }
        }

        @keyframes communitySpark {
          0%, 100% { transform: scale(.82) rotate(0deg); opacity: .55; }
          50% { transform: scale(1.25) rotate(14deg); opacity: 1; }
        }

        @keyframes communityUnderline {
          0%, 100% { width: 3.5rem; opacity: .72; transform: translateX(0); }
          50% { width: 5.25rem; opacity: 1; transform: translateX(-4px); }
        }

        @keyframes communityWordWave {
          0%, 100% { transform: translateY(0); }
          28% { transform: translateY(-7px); }
          56% { transform: translateY(2px); }
        }

        .community-core {
          animation: communityCoreFloat 4.8s ease-in-out infinite;
        }

        .community-avatar-a {
          animation: communityAvatarFloat 4.2s ease-in-out infinite;
        }

        .community-avatar-b {
          animation: communityAvatarFloat 4.8s ease-in-out infinite .5s;
        }

        .community-avatar-c {
          animation: communityAvatarFloat 4.5s ease-in-out infinite .9s;
        }

        .community-orbit-a {
          transform-origin: center;
          animation: communityOrbitDrift 8s ease-in-out infinite;
        }

        .community-orbit-b {
          transform-origin: center;
          animation: communityOrbitDrift 9.5s ease-in-out infinite reverse;
        }

        .community-spark-a {
          animation: communitySpark 2.8s ease-in-out infinite;
        }

        .community-spark-b {
          animation: communitySpark 3.1s ease-in-out infinite .45s;
        }

        .community-underline {
          animation: communityUnderline 3.4s ease-in-out infinite;
        }

        .community-word-wave {
          display: inline-block;
          animation: communityWordWave 2.8s ease-in-out infinite;
          will-change: transform;
        }

        @media (max-width: 639px) {
          .community-word-wave {
            animation: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .community-core,
          .community-avatar-a,
          .community-avatar-b,
          .community-avatar-c,
          .community-orbit-a,
          .community-orbit-b,
          .community-spark-a,
          .community-spark-b,
          .community-underline,
          .community-word-wave {
            animation: none;
          }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_22%_18%,rgba(236,72,153,0.10),transparent_24%),radial-gradient(circle_at_80%_12%,rgba(124,58,237,0.14),transparent_27%),radial-gradient(circle_at_50%_92%,rgba(124,58,237,0.08),transparent_32%)]" />
      <DecorativeOrbit />

      <div className="relative z-10 mx-auto max-w-[720px]">
        <div className="relative mx-auto mb-3 h-[86px] w-[170px] sm:mb-4 sm:h-[132px] sm:w-[280px]">
          <FloatingAvatar
            className="community-avatar-a right-3 top-9 hidden sm:grid"
            initials="آ"
            src="/avatars/weekly-discovery/ahmad-rahime.webp"
            alt="آواتار احمد رحیمی"
          />
          <FloatingAvatar
            className="community-avatar-b left-8 top-7 hidden sm:grid"
            initials="ع"
            src="/avatars/weekly-discovery/ali-rezaei.webp"
            alt="آواتار علی رضایی"
          />
          <FloatingAvatar
            className="community-avatar-c left-1 bottom-3 hidden sm:grid"
            initials="س"
            src="/avatars/weekly-discovery/sara-mohammadi.webp"
            alt="آواتار سارا محمدی"
          />

          <div className="community-core absolute left-1/2 top-1/2 grid h-[72px] w-[72px] place-items-center rounded-[22px] bg-gradient-to-br from-violet-700 to-violet-400 text-white shadow-[0_18px_42px_rgba(109,40,217,0.24)] sm:h-[108px] sm:w-[108px] sm:rounded-[28px]">
            <UsersRound aria-hidden="true" className="h-9 w-9 stroke-[2.5] sm:h-13 sm:w-13" />
          </div>

          <Sparkles className="community-spark-a absolute right-[26%] top-1 h-3.5 w-3.5 fill-amber-300 text-amber-300 drop-shadow-[0_8px_18px_rgba(245,158,11,0.35)] sm:right-[32%] sm:h-4 sm:w-4" />
          <Sparkles className="community-spark-b absolute left-[24%] bottom-2 h-3.5 w-3.5 fill-violet-500 text-violet-500 drop-shadow-[0_8px_18px_rgba(124,58,237,0.35)] sm:left-[25%] sm:bottom-3 sm:h-4 sm:w-4" />
        </div>

        <h3 className="flex flex-wrap items-center justify-center gap-x-1.5 text-[21px] font-black leading-tight tracking-tight text-slate-950 sm:gap-x-2 sm:text-[29px] lg:text-[32px]">
          {["ما", "یک", "جامعه", "فعالیم!"].map((word, index) => (
            <span
              key={word}
              className="community-word-wave"
              style={{ animationDelay: `${index * 0.16}s` }}
            >
              {word}
            </span>
          ))}
        </h3>

        <div className="community-underline mx-auto mt-3 h-1.5 rounded-full bg-gradient-to-l from-violet-700 to-violet-300" />

        <p className="mx-auto mt-3 max-w-[610px] text-[12px] font-semibold leading-6 text-slate-700 sm:mt-4 sm:text-sm sm:leading-7 md:text-[14.5px]">
          باهم کشف می‌کنیم، تست می‌کنیم، بازخورد می‌دهیم و محصولات تازه را بهتر دیده می‌کنیم.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-4 sm:gap-3">
          {stats.map((stat) => (
            <CommunityStatCard key={stat.label} stat={stat} />
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:mt-5 sm:grid-cols-[1fr_1.45fr] sm:gap-3">
          <Link
            href="/me?view=product-submit-product"
            aria-label="معرفی محصول در رواج"
            title="معرفی محصول"
            className="group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-[12px] font-black text-slate-900 no-underline shadow-[0_14px_34px_rgba(43,31,93,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:text-violet-700 sm:h-12 sm:px-5 sm:text-[13px]"
          >
            <UsersRound className="h-5 w-5 text-violet-600 transition-transform duration-300 group-hover:scale-110" />
            <span>معرفی محصول</span>
          </Link>

          <Link
            href="/weekly-discovery"
            aria-label="پیوستن به جامعه رواج"
            title="به جامعه رواج بپیوند"
            className="group inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-[12px] font-black text-white no-underline shadow-[0_18px_42px_rgba(109,40,217,0.25)] transition-all duration-300 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 sm:h-12 sm:px-5 sm:text-[13px]"
          >
            <Send className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            <span>به جامعه رواج بپیوند</span>
            <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function ReviewsPanel() {
  return (
    <div>
      <div className="relative mb-4 text-right sm:mb-5 sm:min-h-[82px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id="ravaj-community-reviews-title" className="flex w-fit items-center justify-end gap-1.5 text-[22px] font-black leading-tight text-slate-950 sm:mr-0 sm:ml-auto sm:gap-2 md:text-[29px]">
              <UsersRound aria-hidden="true" className="h-7 w-7 shrink-0 text-violet-600 sm:h-8 sm:w-8" />
              <span>جامعه رواج</span>
            </h3>
          </div>

          <Link
            href="/weekly-discovery"
            aria-label="مشاهده همه نظرهای جامعه رواج"
            title="مشاهده همه نظرات"
            className="group inline-flex h-10 w-fit shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-violet-50 px-3 text-[11px] font-black text-violet-700 no-underline shadow-[0_12px_34px_rgba(109,40,217,0.08)] transition-all duration-300 hover:-translate-x-1 hover:bg-violet-100 sm:absolute sm:left-0 sm:top-2 sm:h-11 sm:gap-2 sm:px-4 sm:text-[12px]"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1 sm:h-4 sm:w-4" />
            <span>مشاهده همه نظرات</span>
          </Link>
        </div>

        <p className="mt-2 max-w-full text-right text-[12px] font-semibold leading-6 text-slate-500 sm:mr-0 sm:ml-auto sm:w-fit sm:text-sm sm:leading-7">
          تجربه واقعی کاربران، سازنده‌ها و کاوشگران محصول در رواج.
        </p>
      </div>

      <div
        itemScope
        itemType="https://schema.org/ItemList"
        aria-labelledby="ravaj-community-reviews-title"
        className="grid gap-3 sm:gap-4 md:grid-cols-3 md:items-start"
      >
        <meta itemProp="name" content={REVIEWS_LIST_NAME} />
        <meta itemProp="numberOfItems" content={String(reviews.length)} />

        {reviews.map((review, index) => (
          <ReviewCard key={review.name} review={review} position={index + 1} />
        ))}
      </div>

      <div className="mt-5 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <div className="flex -space-x-3 space-x-reverse">
          {members.map((member) => (
            <span
              key={member.initials}
              className={cn(
                "relative grid h-10 w-10 overflow-hidden rounded-full border-4 border-white bg-gradient-to-br shadow-md",
                member.className
              )}
            >
              <Image
                src={member.avatarSrc}
                alt={member.avatarAlt}
                fill
                sizes="40px"
                className="object-cover"
              />
            </span>
          ))}
          <span className="grid h-10 min-w-14 place-items-center rounded-full border-4 border-white bg-violet-100 px-3 text-sm font-black text-violet-700 shadow-md">
            +۹۹
          </span>
        </div>

        <p className="text-center text-[13px] font-bold leading-7 text-slate-500 sm:text-right">
          و هزاران نفر دیگر در رواج فعال‌اند.
        </p>
      </div>
    </div>
  );
}

function ReviewCard({
  review,
  position,
}: {
  review: Review;
  position: number;
}) {
  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`community-review-${position}-author`}
      aria-describedby={`community-review-${position}-text`}
      className="group relative flex min-h-[268px] flex-col overflow-hidden rounded-[22px] border border-slate-100 bg-white p-3.5 text-right shadow-[0_14px_42px_rgba(43,31,93,0.06)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_24px_72px_rgba(109,40,217,0.13)] sm:rounded-[26px] sm:p-4 lg:min-h-[338px] xl:min-h-[360px]"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={`نظر ${review.name} درباره رواج`} />
      <meta itemProp="description" content={review.text} />
      <meta itemProp="url" content={review.profileHref} />
      <meta itemProp="image" content={review.avatarSrc} />
      <span className="pointer-events-none absolute left-4 top-5 z-0 text-violet-500/60">
        <Quote className="h-8 w-8 fill-violet-500/10 stroke-[2.3]" />
      </span>

      <div className="relative z-10 flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <span
            className={cn(
              "relative grid h-14 w-14 overflow-hidden rounded-full bg-gradient-to-br shadow-[0_12px_28px_rgba(43,31,93,0.12)]",
              review.avatarClassName
            )}
          >
            <Image
              src={review.avatarSrc}
              alt={review.avatarAlt}
              fill
              sizes="56px"
              className="object-cover"
            />
          </span>
          <span className="absolute -bottom-1 -left-1 grid h-6 w-6 place-items-center rounded-full bg-violet-600 text-white shadow-md">
            <BadgeCheck className="h-3.5 w-3.5 fill-white/15" />
          </span>
        </div>

        <div className="min-w-0 flex-1 pl-8">
          <Link
            href={review.profileHref}
            id={`community-review-${position}-author`}
            aria-label={`مشاهده پروفایل ${review.name}`}
            title={review.name}
            className="block truncate text-[15px] font-black leading-6 text-slate-950 no-underline transition-colors duration-300 hover:text-violet-700"
          >
            {review.name}
          </Link>
          <Link
            href={review.productHref}
            aria-label={`مشاهده ${review.role}`}
            title={review.role}
            className="mt-0.5 block truncate text-[11px] font-bold leading-5 text-slate-500 no-underline transition-colors duration-300 hover:text-violet-600"
          >
            {review.role}
          </Link>
        </div>
      </div>

      <p id={`community-review-${position}-text`} className="relative z-10 mt-4 line-clamp-4 text-[12px] font-bold leading-6 text-slate-900 sm:mt-5 sm:line-clamp-5 sm:text-[12.5px] sm:leading-7 lg:text-[13px] lg:leading-8">
        {review.text}
      </p>

      <MetricPill review={review} />

      <div className="relative z-10 mt-auto pt-4">
        <div className="mb-3 h-px w-full bg-gradient-to-l from-transparent via-slate-200 to-transparent" />

        <div className="grid grid-cols-2 gap-3">
          <SmallCounter
            href="/weekly-discovery?type=likes"
            icon={Heart}
            value={review.likes}
            iconClassName="fill-rose-500 text-rose-500"
          />
          <SmallCounter
            href="/weekly-discovery?type=comments"
            icon={MessageCircle}
            value={review.comments}
            iconClassName="text-slate-500"
          />
        </div>
      </div>
    </article>
  );
}

function CommunityStatCard({ stat }: { stat: Stat }) {
  const Icon = stat.icon;

  return (
    <div className="rounded-2xl border border-white/80 bg-white/70 p-2.5 shadow-[0_14px_36px_rgba(43,31,93,0.08)] backdrop-blur sm:p-3">
      <span
        className={cn(
          "mx-auto mb-2 grid h-9 w-9 place-items-center rounded-2xl",
          stat.accent === "violet" && "bg-violet-100 text-violet-600",
          stat.accent === "emerald" && "bg-emerald-100 text-emerald-600",
          stat.accent === "amber" && "bg-rose-100 text-rose-600",
          stat.accent === "blue" && "bg-blue-100 text-blue-600"
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <strong className="block text-[16px] font-black leading-6 text-slate-950 sm:text-[18px] sm:leading-7">
        {stat.value}
      </strong>
      <span className="block text-[10px] font-bold leading-4 text-slate-600 sm:text-[10.5px] sm:leading-5">
        {stat.label}
      </span>
    </div>
  );
}

function MetricPill({ review }: { review: Review }) {
  const Icon = review.metricIcon;

  return (
    <div
      className={cn(
        "relative z-10 mt-4 flex items-center justify-center gap-2.5 rounded-[22px] px-3 py-2.5 sm:mt-5 sm:gap-3 sm:rounded-[24px] sm:py-3",
        review.metricAccent === "violet" && "bg-violet-50 text-violet-700",
        review.metricAccent === "emerald" && "bg-emerald-50 text-emerald-700",
        review.metricAccent === "amber" && "bg-amber-50 text-amber-700",
        review.metricAccent === "blue" && "bg-blue-50 text-blue-700"
      )}
    >
      <span
        className={cn(
          "grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/70 shadow-sm",
          review.metricAccent === "violet" && "text-violet-600",
          review.metricAccent === "emerald" && "text-emerald-600",
          review.metricAccent === "amber" && "text-amber-600",
          review.metricAccent === "blue" && "text-blue-600"
        )}
      >
        <Icon className="h-5 w-5" />
      </span>

      <div>
        <strong className="block text-[20px] font-black leading-6">
          {review.metricValue}
        </strong>
        <span className="block text-[11px] font-black leading-5">
          {review.metricLabel}
        </span>
      </div>
    </div>
  );
}

function SmallCounter({
  href,
  icon: Icon,
  value,
  iconClassName,
}: {
  href: string;
  icon: ElementType;
  value: string;
  iconClassName?: string;
}) {
  return (
    <Link
      href={href}
      className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-3 py-2 text-[14px] font-black text-slate-700 no-underline transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
    >
      <Icon
        className={cn(
          "h-5 w-5 transition-transform duration-300 group-hover:scale-110",
          iconClassName
        )}
      />
      <span>{value}</span>
    </Link>
  );
}

function FloatingAvatar({
  initials,
  src,
  alt,
  className,
}: {
  initials: string;
  src: string;
  alt: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "absolute z-10 grid h-12 w-12 overflow-hidden rounded-full border-4 border-white bg-gradient-to-br from-violet-100 to-rose-100 shadow-[0_14px_34px_rgba(43,31,93,0.16)] sm:h-14 sm:w-14",
        className
      )}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes="56px"
        className="object-cover"
      />
      <span className="sr-only">{initials}</span>
    </span>
  );
}

function DecorativeOrbit() {
  return (
    <>
      <span className="community-orbit-a pointer-events-none absolute right-[18%] top-[17%] hidden h-44 w-44 rounded-full border border-dashed border-violet-300/50 sm:block sm:h-52 sm:w-52" />
      <span className="community-orbit-b pointer-events-none absolute left-[14%] top-[19%] hidden h-32 w-32 rounded-full border border-dashed border-violet-200/70 sm:block sm:h-40 sm:w-40" />
      <span className="community-spark-a pointer-events-none absolute right-10 top-10 h-2 w-2 rounded-full bg-amber-400 shadow-[90px_30px_0_-1px_rgba(124,58,237,0.85),160px_120px_0_0_rgba(245,158,11,0.75),230px_70px_0_-1px_rgba(236,72,153,0.9)]" />
    </>
  );
}
