"use client";

// Version: tablet 2x2 gift offers + cleaned gift header + mobile-centered final CTA.
// Fixes: gift offer preview shows 2 columns x 2 rows on tablet and 1024px, while desktop can show 4 in one row.
// Place media files in: public/images/hamrahi/order
// The intro section remains universal for physical, digital, service, and non-physical products.

import React, { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { getHamrahiBySlug } from "@/lib/ravaj-hamrahi";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Crown,
  Eye,
  Gift,
  Globe2,
  Heart,
  Image as ImageIcon,
  Info,
  ListChecks,
  Lock,
  MessageCircle,
  PackageCheck,
  Play,
  Rocket,
  ShieldCheck,
  Share2,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Upload,
  Users,
  Video,
  WalletCards,
  Zap,
  type LucideIcon,
} from "lucide-react";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toPersianDigits(value: number | string) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

type Tone = "violet" | "emerald" | "orange" | "sky" | "rose" | "slate" | "amber";

type SupportPackage = {
  id: string;
  title: string;
  price: string;
  badge?: string;
  icon: LucideIcon;
  tone: Tone;
  category: "starter" | "popular" | "vip";
  shortDescription: string;
  delivery: string;
  perks: string[];
};

type Supporter = {
  name: string;
  role: string;
  amount: string;
  time: string;
  visibility: "عمومی" | "ناشناس";
  avatar: string;
};

type RoadmapItem = {
  title: string;
  description: string;
  date: string;
  status: "done" | "active" | "next" | "locked";
  icon: LucideIcon;
  /**
   * یک خروجی قابل فهم از این مرحله؛ برای هر نوع محصول قابل استفاده است:
   * نمونه فیزیکی: نمونه اولیه، تولید آزمایشی، ارسال
   * نمونه دیجیتال: MVP، نسخه بتا، انتشار
   * نمونه خدمت/غیرفیزیکی: طراحی فرایند، اجرای پایلوت، تحویل نهایی
   */
  deliverable: string;
};

type UpdateItem = {
  title: string;
  date: string;
  relativeTime: string;
  tag: string;
  description: string;
  details: string;
  relatedStage: string;
  status: "done" | "inProgress" | "important";
  icon: LucideIcon;
  tone: Tone;
};

type DiscussionSort = "newest" | "popular" | "answered";
type DiscussionTag = "تجربه مشابه" | "پیشنهاد" | "سوال" | "گزارش مشکل";

type DiscussionReply = {
  id: number;
  name: string;
  avatar: string;
  time: string;
  text: string;
  likes: number;
  liked?: boolean;
};

type DiscussionItem = {
  id: number;
  name: string;
  badge: DiscussionTag;
  time: string;
  avatar: string;
  text: string;
  likes: number;
  liked?: boolean;
  replies: DiscussionReply[];
};

type QuestionCategory = "مالی" | "دسترسی" | "حقوقی" | "امنیت" | "همراهی";

type QuestionItem = {
  id: string;
  question: string;
  answer: string;
  summary: string;
  category: QuestionCategory;
  replies: string;
  icon: LucideIcon;
  tone: Tone;
  important?: boolean;
};

export type HamrahiMediaItem = {
  id: string;
  type: "image" | "video";
  /**
   * مسیر فایل داخل public نکست‌جی‌اس.
   * اگر فایل‌ها را اینجا می‌گذاری:
   * C:\Users\Rohia\Desktop\Rawag\rawag\public\images\hamrahi\order
   * مسیر قابل استفاده در کد باید این باشد:
   * /images/hamrahi/order/filename.ext
   */
  src: string;
  /** برای ویدیو: یکی از PNGها را به عنوان poster بده */
  poster?: string;
  title: string;
  alt: string;
  duration?: string;
};

const HAMRAHI_ORDER_MEDIA_BASE = "/images/hamrahi/order";

/**
 * نام فایل‌ها را در فولدر public/images/hamrahi/order این‌طور بگذار:
 * - demo.mp4
 * - image-1.png
 * - image-2.png
 * - image-3.png
 * - image-4.png
 *
 * اگر اسم فایل‌ها فرق دارد، فقط همین آرایه را تغییر بده.
 */
export const defaultHamrahiMediaItems: HamrahiMediaItem[] = [
  {
    id: "product-demo-video",
    type: "video",
    src: `${HAMRAHI_ORDER_MEDIA_BASE}/demo.mp4`,
    poster: `${HAMRAHI_ORDER_MEDIA_BASE}/image-1.png`,
    title: "دموی ویدئویی محصول",
    alt: "دموی ابزار مدیریت سفارش اینستاگرام",
    duration: "۱:۲۵",
  },
  {
    id: "product-image-1",
    type: "image",
    src: `${HAMRAHI_ORDER_MEDIA_BASE}/image-1.png`,
    title: "نمای داشبورد",
    alt: "تصویر نمای داشبورد محصول",
  },
  {
    id: "product-image-2",
    type: "image",
    src: `${HAMRAHI_ORDER_MEDIA_BASE}/image-2.png`,
    title: "مدیریت سفارش‌ها",
    alt: "تصویر مدیریت سفارش‌ها",
  },
  {
    id: "product-image-3",
    type: "image",
    src: `${HAMRAHI_ORDER_MEDIA_BASE}/image-3.png`,
    title: "گزارش فروش",
    alt: "تصویر گزارش فروش",
  },
  {
    id: "product-image-4",
    type: "image",
    src: `${HAMRAHI_ORDER_MEDIA_BASE}/image-4.png`,
    title: "نمای موبایل",
    alt: "تصویر نمای موبایل محصول",
  },
];

const toneClasses: Record<Tone, { text: string; border: string; soft: string; icon: string; rgb: string }> = {
  violet: {
    text: "text-violet-700",
    border: "border-violet-200",
    soft: "bg-violet-50",
    icon: "bg-violet-100 text-violet-700",
    rgb: "109,40,217",
  },
  emerald: {
    text: "text-emerald-700",
    border: "border-emerald-200",
    soft: "bg-emerald-50",
    icon: "bg-emerald-100 text-emerald-700",
    rgb: "5,150,105",
  },
  orange: {
    text: "text-orange-700",
    border: "border-orange-200",
    soft: "bg-orange-50",
    icon: "bg-orange-100 text-orange-700",
    rgb: "234,88,12",
  },
  sky: {
    text: "text-sky-700",
    border: "border-sky-200",
    soft: "bg-sky-50",
    icon: "bg-sky-100 text-sky-700",
    rgb: "2,132,199",
  },
  rose: {
    text: "text-rose-700",
    border: "border-rose-200",
    soft: "bg-rose-50",
    icon: "bg-rose-100 text-rose-700",
    rgb: "225,29,72",
  },
  slate: {
    text: "text-slate-700",
    border: "border-slate-200",
    soft: "bg-slate-50",
    icon: "bg-slate-100 text-slate-700",
    rgb: "71,85,105",
  },
  amber: {
    text: "text-amber-700",
    border: "border-amber-200",
    soft: "bg-amber-50",
    icon: "bg-amber-100 text-amber-700",
    rgb: "217,119,6",
  },
};

const supportPackages: SupportPackage[] = [
  {
    id: "starter",
    title: "حامی پایه",
    price: "۵۰٬۰۰۰ تومان",
    icon: Gift,
    tone: "slate",
    category: "starter",
    shortDescription: "برای همراهی سبک و دریافت خبرهای مهم مسیر ساخت.",
    delivery: "فعال‌سازی پس از رسیدن پروژه به هدف",
    perks: ["دریافت آپدیت‌های مسیر ساخت", "نمایش نام در فهرست همراهان", "دسترسی به خبرنامه محصول"],
  },
  {
    id: "basic",
    title: "حامی معمولی",
    price: "۱۰۰٬۰۰۰ تومان",
    icon: Heart,
    tone: "violet",
    category: "starter",
    shortDescription: "برای کسانی که می‌خواهند جزو همراهان اولیه باشند.",
    delivery: "دسترسی زودهنگام پس از نسخه بتا",
    perks: ["ذکر نام در صفحه همراهان", "دسترسی زودهنگام به نسخه بتا", "خبرنامه و آپدیت‌های محصول"],
  },
  {
    id: "silver",
    title: "حامی نقره‌ای",
    price: "۳۰۰٬۰۰۰ تومان",
    icon: Star,
    tone: "violet",
    category: "popular",
    badge: "پیشنهاد ویژه",
    shortDescription: "بهترین انتخاب برای همراهانی که استفاده واقعی از محصول دارند.",
    delivery: "۳ ماه استفاده رایگان پس از انتشار",
    perks: ["همه موارد سطح قبل", "استفاده رایگان ۳ ماهه پس از انتشار", "دسترسی به کانال ویژه همراهان"],
  },
  {
    id: "pro",
    title: "حامی حرفه‌ای",
    price: "۶۰۰٬۰۰۰ تومان",
    icon: Zap,
    tone: "sky",
    category: "popular",
    shortDescription: "برای کاربرانی که می‌خواهند بازخوردشان روی محصول اثر بگذارد.",
    delivery: "دعوت به تست خصوصی نسخه اولیه",
    perks: ["دعوت به تست خصوصی", "اولویت در ثبت پیشنهاد ویژگی", "دسترسی به گزارش‌های مسیر ساخت"],
  },
  {
    id: "gold",
    title: "حامی طلایی",
    price: "۱٬۰۰۰٬۰۰۰ تومان",
    icon: Crown,
    tone: "orange",
    category: "vip",
    shortDescription: "برای همراهی ویژه و دریافت مزایای اختصاصی‌تر.",
    delivery: "جلسه بازخورد و مزایای ویژه پس از لانچ",
    perks: ["همه موارد سطوح قبل", "مشاوره ۱ ساعته رایگان", "نام شما به‌عنوان حامی ویژه"],
  },
  {
    id: "team",
    title: "حامی تیمی",
    price: "۲٬۵۰۰٬۰۰۰ تومان",
    icon: Users,
    tone: "emerald",
    category: "vip",
    shortDescription: "برای تیم‌ها و کسب‌وکارهایی که می‌خواهند زودتر وارد محصول شوند.",
    delivery: "فعال‌سازی تیمی پس از نسخه پایدار",
    perks: ["همه مزایای طلایی", "دسترسی تیمی برای ۵ نفر", "جلسه راه‌اندازی اختصاصی"],
  },
];

const supporters: Supporter[] = [
  { name: "سارا محمدی", role: "صاحب فروشگاه لباس زنانه", amount: "۵۰۰٬۰۰۰ تومان", time: "۲ ساعت پیش", visibility: "عمومی", avatar: "س" },
  { name: "حسین رضایی", role: "عکاس و تولیدکننده محتوا", amount: "۳۰۰٬۰۰۰ تومان", time: "۵ ساعت پیش", visibility: "عمومی", avatar: "ح" },
  { name: "مریم اسدی", role: "مدیر فروش آنلاین", amount: "۲۰۰٬۰۰۰ تومان", time: "۱ روز پیش", visibility: "عمومی", avatar: "م" },
  { name: "علی قربانی", role: "تولیدکننده لوازم آرایشی", amount: "۱۰۰٬۰۰۰ تومان", time: "۲ روز پیش", visibility: "عمومی", avatar: "ع" },
  { name: "نرگس یوسفی", role: "علاقه‌مند به کسب‌وکار", amount: "۵۰٬۰۰۰ تومان", time: "۲ روز پیش", visibility: "ناشناس", avatar: "ن" },
  { name: "رضا کیانی", role: "مدیر پیج فروش اکسسوری", amount: "۷۵۰٬۰۰۰ تومان", time: "۳ روز پیش", visibility: "عمومی", avatar: "ر" },
  { name: "الهام شریفی", role: "ادمین فروشگاه آنلاین", amount: "۲۵۰٬۰۰۰ تومان", time: "۳ روز پیش", visibility: "عمومی", avatar: "ا" },
  { name: "محمدرضا حسنی", role: "کارآفرین", amount: "۱٬۰۰۰٬۰۰۰ تومان", time: "۴ روز پیش", visibility: "عمومی", avatar: "م" },
  { name: "فاطمه نادری", role: "طراح محصول", amount: "۱۵۰٬۰۰۰ تومان", time: "۴ روز پیش", visibility: "ناشناس", avatar: "ف" },
  { name: "پویا احمدی", role: "مشاور فروش", amount: "۴۰۰٬۰۰۰ تومان", time: "۵ روز پیش", visibility: "عمومی", avatar: "پ" },
  { name: "آرزو صادقی", role: "صاحب برند پوشاک", amount: "۶۰۰٬۰۰۰ تومان", time: "۵ روز پیش", visibility: "عمومی", avatar: "آ" },
  { name: "کیان بهرامی", role: "توسعه‌دهنده وب", amount: "۳۵۰٬۰۰۰ تومان", time: "۶ روز پیش", visibility: "عمومی", avatar: "ک" },
];

const roadmap: RoadmapItem[] = [
  {
    title: "شناخت مسئله",
    description: "بررسی نیاز، مخاطب هدف و ارزش اصلی محصول یا خدمت.",
    date: "تکمیل شده",
    status: "done",
    icon: Target,
    deliverable: "نیاز و فرضیه محصول",
  },
  {
    title: "طراحی راه‌حل",
    description: "تبدیل ایده به طرح قابل اجرا؛ مناسب محصول فیزیکی، دیجیتال یا خدمت.",
    date: "تکمیل شده",
    status: "done",
    icon: Sparkles,
    deliverable: "طرح اولیه و محدوده نسخه اول",
  },
  {
    title: "ساخت نسخه اولیه",
    description: "ساخت نمونه، MVP، نمونه آزمایشی یا نسخه پایلوت برای بررسی واقعی.",
    date: "در حال انجام",
    status: "active",
    icon: Zap,
    deliverable: "نمونه قابل تست",
  },
  {
    title: "تست با همراهان",
    description: "دریافت بازخورد از همراهان اولیه و اصلاح تجربه یا کیفیت محصول.",
    date: "مرحله بعد",
    status: "next",
    icon: MessageCircle,
    deliverable: "بازخورد و اصلاحات",
  },
  {
    title: "آماده‌سازی تحویل",
    description: "آماده‌سازی ارسال، فعال‌سازی، دسترسی، اجرا یا ارائه خدمت به همراهان.",
    date: "در برنامه",
    status: "locked",
    icon: PackageCheck,
    deliverable: "برنامه تحویل",
  },
  {
    title: "رونمایی عمومی",
    description: "انتشار یا عرضه رسمی محصول برای کاربران عمومی پس از تکمیل مراحل.",
    date: "در آینده",
    status: "locked",
    icon: Rocket,
    deliverable: "عرضه نهایی",
  },
];

const updates: UpdateItem[] = [
  {
    title: "نمونه قابل تست آماده شد",
    date: "۲۰ خرداد ۱۴۰۳",
    relativeTime: "۲ روز پیش",
    tag: "جدید",
    description: "نسخه اولیه محصول برای بررسی داخلی آماده شد و چند سناریوی اصلی تست شدند.",
    details: "در این آپدیت، سازنده گزارش می‌دهد کدام بخش از محصول یا خدمت آماده شده، چه چیزی تست شده و در مرحله بعد چه اصلاحاتی انجام می‌شود.",
    relatedStage: "ساخت نسخه اولیه",
    status: "inProgress",
    icon: BarChart3,
    tone: "violet",
  },
  {
    title: "برنامه تحویل اولیه مشخص شد",
    date: "۱۵ خرداد ۱۴۰۳",
    relativeTime: "۷ روز پیش",
    tag: "برنامه تحویل",
    description: "روش تحویل یا فعال‌سازی برای همراهان اولیه مشخص شد و زمان‌بندی اولیه ثبت شد.",
    details: "این مورد برای هر نوع محصول قابل استفاده است؛ ارسال محصول فیزیکی، فعال‌سازی دسترسی دیجیتال، شروع ارائه خدمت یا تحویل محتوای آموزشی.",
    relatedStage: "آماده‌سازی تحویل",
    status: "done",
    icon: PackageCheck,
    tone: "sky",
  },
  {
    title: "بازخوردهای همراهان بررسی شد",
    date: "۱۰ خرداد ۱۴۰۳",
    relativeTime: "۱۲ روز پیش",
    tag: "بازخورد",
    description: "چند پیشنهاد مهم همراهان بررسی شد و بخشی از آن‌ها وارد برنامه اصلاحات شد.",
    details: "نمایش این نوع آپدیت باعث می‌شود همراهان حس کنند نظرشان دیده می‌شود و مسیر ساخت واقعاً با مشارکت آن‌ها جلو می‌رود.",
    relatedStage: "تست با همراهان",
    status: "done",
    icon: MessageCircle,
    tone: "emerald",
  },
  {
    title: "محدوده نسخه اول ساده‌تر شد",
    date: "۵ خرداد ۱۴۰۳",
    relativeTime: "۱۷ روز پیش",
    tag: "تصمیم محصول",
    description: "برای تحویل سریع‌تر، چند قابلیت فرعی به نسخه بعدی منتقل شد.",
    details: "این آپدیت برای شفافیت بسیار مهم است؛ چون نشان می‌دهد سازنده درباره تغییرات، محدودیت‌ها و تصمیم‌های مسیر ساخت صادقانه گزارش می‌دهد.",
    relatedStage: "طراحی راه‌حل",
    status: "important",
    icon: Target,
    tone: "orange",
  },
  {
    title: "هزینه‌های مرحله اول ثبت شد",
    date: "۱ خرداد ۱۴۰۳",
    relativeTime: "۲۱ روز پیش",
    tag: "شفافیت",
    description: "هزینه‌های اولیه طراحی، تولید یا آماده‌سازی محصول در گزارش داخلی ثبت شد.",
    details: "این نوع آپدیت برای اعتمادسازی کاربرد دارد و می‌تواند برای محصول فیزیکی، دیجیتال یا خدمت استفاده شود.",
    relatedStage: "شناخت مسئله",
    status: "done",
    icon: WalletCards,
    tone: "slate",
  },
];

const discussionComments: DiscussionItem[] = [
  {
    id: 1,
    name: "سارا محمدی",
    badge: "تجربه مشابه",
    time: "۲ ساعت پیش",
    avatar: "س",
    text: "ما برای فروشگاه‌مان چند بار بین دایرکت، اکسل و یادداشت‌ها گم شدیم. اگر این محصول بتواند سفارش‌ها را یکجا نگه دارد، واقعاً ارزش همراهی دارد.",
    likes: 23,
    replies: [
      {
        id: 101,
        name: "سازنده",
        avatar: "س",
        time: "۱ ساعت پیش",
        text: "دقیقاً همین درد اصلی را هدف گرفته‌ایم؛ ثبت سفارش، وضعیت پرداخت و ارسال باید در یک جریان ساده دیده شود.",
        likes: 7,
      },
    ],
  },
  {
    id: 2,
    name: "علی قاسمی",
    badge: "پیشنهاد",
    time: "۵ ساعت پیش",
    avatar: "ع",
    text: "به نظرم امکان خروجی گرفتن از سفارش‌ها و فیلتر کردن بر اساس وضعیت ارسال خیلی مهم است. این قابلیت برای هر نوع فروشگاه کاربرد دارد.",
    likes: 15,
    replies: [],
  },
  {
    id: 3,
    name: "نگین صادقی",
    badge: "سوال",
    time: "دیروز",
    avatar: "ن",
    text: "هدیه‌های همراهی بعد از رسیدن به هدف فعال می‌شود یا از همین الان قابل استفاده است؟",
    likes: 9,
    replies: [
      {
        id: 301,
        name: "رواج",
        avatar: "ر",
        time: "دیروز",
        text: "هدیه‌ها بعد از رسیدن پروژه به حداقل هدف و شروع اجرای رسمی فعال می‌شوند. جزئیات هر هدیه در بخش هدیه‌های همراهی مشخص است.",
        likes: 4,
      },
    ],
  },
  {
    id: 4,
    name: "محسن زمانی",
    badge: "گزارش مشکل",
    time: "۲ روز پیش",
    avatar: "م",
    text: "مشکل ما فقط ثبت سفارش نیست؛ پیگیری اینکه مشتری پرداخت کرده یا نه هم خیلی مهم است. لطفاً این قسمت را در مسیر ساخت جدی بگیرید.",
    likes: 18,
    replies: [],
  },
  {
    id: 5,
    name: "الهام شریفی",
    badge: "پیشنهاد",
    time: "۳ روز پیش",
    avatar: "ا",
    text: "اگر برای محصول‌های فیزیکی امکان ثبت کد رهگیری یا وضعیت ارسال هم باشد، این صفحه برای کسب‌وکارهای بیشتری کاربردی می‌شود.",
    likes: 12,
    replies: [],
  },
  {
    id: 6,
    name: "رضا کیانی",
    badge: "سوال",
    time: "۴ روز پیش",
    avatar: "ر",
    text: "اگر پروژه به هدف نرسد، مبلغ همراهی دقیقاً چطور برمی‌گردد؟",
    likes: 11,
    replies: [
      {
        id: 601,
        name: "رواج",
        avatar: "ر",
        time: "۳ روز پیش",
        text: "در صورت نرسیدن به حداقل هدف، بازگشت وجه طبق قوانین شفاف رواج انجام می‌شود.",
        likes: 5,
      },
    ],
  },
];

const discussionTags: Array<DiscussionTag | "همه"> = ["همه", "تجربه مشابه", "پیشنهاد", "سوال", "گزارش مشکل"];

function discussionTagClasses(tag: DiscussionTag) {
  const classes: Record<DiscussionTag, string> = {
    "تجربه مشابه": "bg-emerald-50 text-emerald-700 ring-emerald-100",
    "پیشنهاد": "bg-violet-50 text-violet-700 ring-violet-100",
    "سوال": "bg-sky-50 text-sky-700 ring-sky-100",
    "گزارش مشکل": "bg-orange-50 text-orange-700 ring-orange-100",
  };

  return classes[tag];
}

const questions: QuestionItem[] = [
  {
    id: "refund",
    question: "اگر پروژه به هدف نرسد، مبلغ به من بازگردانده می‌شود؟",
    answer: "بله. اگر پروژه به حداقل هدف مالی نرسد، مبلغ همراهی طبق قوانین رواج بازگردانده می‌شود. این مورد باید قبل از پرداخت کاملاً شفاف باشد تا کاربر با خیال راحت تصمیم بگیرد.",
    summary: "بازگشت وجه در صورت نرسیدن پروژه به حداقل هدف",
    category: "مالی",
    replies: "۱۲ پاسخ",
    icon: ShieldCheck,
    tone: "emerald",
    important: true,
  },
  {
    id: "gift-access",
    question: "هدیه‌های همراهی چه زمانی فعال می‌شوند؟",
    answer: "هدیه‌ها براساس نوع پلن و بعد از رسیدن پروژه به مرحله اجرای رسمی یا تحویل اولیه فعال می‌شوند. زمان و روش دریافت هر هدیه در کارت همان پلن نمایش داده می‌شود.",
    summary: "زمان فعال شدن هدیه‌ها به مرحله تحویل وابسته است",
    category: "دسترسی",
    replies: "۸ پاسخ",
    icon: Gift,
    tone: "violet",
  },
  {
    id: "investment",
    question: "آیا همراهی یعنی سرمایه‌گذاری یا مالکیت در محصول؟",
    answer: "خیر. همراهی برای حمایت از ساخت یا عرضه محصول است و مالکیت، سهام یا سود مالی تضمین‌شده ایجاد نمی‌کند. ارزش همراهی در هدیه‌ها، دسترسی‌ها و مشارکت در مسیر ساخت تعریف می‌شود.",
    summary: "همراهی سرمایه‌گذاری نیست و سود مالی تضمین نمی‌کند",
    category: "حقوقی",
    replies: "۶ پاسخ",
    icon: Info,
    tone: "orange",
  },
  {
    id: "data-security",
    question: "اطلاعات و داده‌های کاربران چطور حفظ می‌شود؟",
    answer: "اطلاعات با دسترسی محدود، سطح‌بندی مجوزها و پشتیبان‌گیری منظم نگهداری می‌شود. اگر محصول به داده حساس نیاز داشته باشد، باید سطح دسترسی و نوع داده‌ها در توضیحات محصول شفاف اعلام شود.",
    summary: "دسترسی محدود، سطح‌بندی مجوزها و پشتیبان‌گیری",
    category: "امنیت",
    replies: "۵ پاسخ",
    icon: Lock,
    tone: "slate",
  },
  {
    id: "updates",
    question: "بعد از همراهی چطور از وضعیت پروژه باخبر می‌شوم؟",
    answer: "سازنده باید از طریق بخش آپدیت‌ها، وضعیت مسیر ساخت، تغییرات مهم، تأخیرها و خروجی هر مرحله را گزارش کند. این گزارش‌ها کمک می‌کنند همراهان بدانند پروژه رها نشده است.",
    summary: "پیگیری مسیر ساخت از طریق آپدیت‌های منظم",
    category: "همراهی",
    replies: "۷ پاسخ",
    icon: Bell,
    tone: "sky",
  },
];

const tabItems = [
  { id: "intro", title: "معرفی", icon: Sparkles },
  { id: "supporters", title: "همراهان", icon: Users },
  { id: "roadmap", title: "مسیر ساخت", icon: Rocket },
  { id: "updates", title: "آپدیت‌ها", icon: Bell, badge: "۳" },
  { id: "discussions", title: "گفت‌وگوها", icon: MessageCircle, badge: "۱۲" },
] as const;

type SectionCardProps = React.HTMLAttributes<HTMLElement> & {
  children: React.ReactNode;
};

function Avatar({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-black text-white ring-4 ring-white",
        className,
      )}
    >
      {label}
    </div>
  );
}

function SectionCard({ children, className = "", ...props }: SectionCardProps) {
  return (
    <section
      {...props}
      className={cn(
        "section-card relative overflow-hidden rounded-[1.35rem] border border-violet-100/80 bg-white shadow-[0_14px_42px_rgba(76,29,149,0.055)] sm:rounded-[1.9rem] sm:shadow-[0_20px_70px_rgba(76,29,149,0.075)]",
        className,
      )}
    >
      {children}
    </section>
  );
}

function Pill({ children, tone = "violet" }: { children: React.ReactNode; tone?: Tone }) {
  const t = toneClasses[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black", t.soft, t.text, t.border)}>
      {children}
    </span>
  );
}

function AnimatedButton({
  children,
  icon: Icon,
  variant = "solid",
  active,
  onClick,
  className,
  type = "button",
}: {
  children: React.ReactNode;
  icon?: LucideIcon;
  variant?: "solid" | "soft" | "ghost" | "orange";
  active?: boolean;
  onClick?: () => void;
  className?: string;
  type?: "button" | "submit" | "reset";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(
        "ravaj-btn group relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border px-4 py-3 text-sm font-black transition-[background-color,border-color,box-shadow,color,filter,transform] duration-300 ease-out active:shadow-none",
        `ravaj-btn-${variant}`,
        active && "is-active",
        className,
      )}
    >
      {Icon ? (
        <span className="ravaj-btn-icon relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full transition-[background-color,color,box-shadow,transform] duration-300">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      ) : null}
      <span className="relative z-10 whitespace-nowrap">{children}</span>
    </button>
  );
}

function DashboardPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div className="h-full w-full rounded-2xl bg-white p-4">
      <div className="mb-4 flex items-center justify-between" dir="rtl">
        <div className="rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">پیش‌نمایش محصول</div>
        <div className="flex items-center gap-2" dir="ltr">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
        </div>
      </div>

      <div className={cn("grid h-[calc(100%-2.5rem)] gap-4", compact ? "grid-cols-[42px_1fr]" : "grid-cols-[72px_1fr]")} dir="ltr">
        <div className="rounded-2xl bg-[#24154d] p-3">
          <div className="mb-4 h-8 rounded-xl bg-white/20" />
          {Array.from({ length: compact ? 3 : 6 }).map((_, i) => (
            <div key={i} className="mb-3 h-7 rounded-xl bg-white/10" />
          ))}
        </div>
        <div className="space-y-4" dir="rtl">
          <div className="grid grid-cols-3 gap-3">
            {["۱۲۸ سفارش", "۴۸ ارسال", "۲۸۰ تکمیل"].map((item) => (
              <div key={item} className="rounded-2xl border border-violet-50 bg-violet-50/55 p-3 text-right text-xs font-bold text-slate-600">
                <div className="mb-2 h-2 w-1/2 rounded-full bg-violet-200" />
                {item}
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between text-xs font-bold text-slate-500">
              <span>گزارش فروش</span>
              <span className="text-emerald-600">+۱۸٪</span>
            </div>
            <div className="flex h-24 items-end gap-2" dir="ltr">
              {[40, 55, 48, 70, 66, 88, 76, 95, 84, 100].map((height, index) => (
                <span key={index} className="flex-1 rounded-t-xl bg-violet-600/80" style={{ height: `${height}%` }} />
              ))}
            </div>
          </div>
          {!compact && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="h-16 rounded-2xl bg-violet-100/70" />
              <div className="h-16 rounded-2xl bg-orange-50" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MediaGallery({ items = defaultHamrahiMediaItems }: { items?: HamrahiMediaItem[] }) {
  const safeItems = items.length > 0 ? items : defaultHamrahiMediaItems;
  const [activeIndex, setActiveIndex] = useState(0);
  const [mediaMode, setMediaMode] = useState<"image" | "video">(safeItems.some((item) => item.type === "image") ? "image" : safeItems[0]?.type ?? "image");
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  const activeItem =
    safeItems[activeIndex]?.type === mediaMode
      ? safeItems[activeIndex]
      : safeItems.find((item) => item.type === mediaMode) ?? safeItems[activeIndex] ?? safeItems[0];
  const isVideo = activeItem?.type === "video";
  const activeSrc = activeItem?.src?.trim();
  const activePoster = activeItem?.poster?.trim();

  const visibleItems = useMemo(() => {
    const filtered = safeItems.filter((item) => item.type === mediaMode);
    return filtered.length > 0 ? filtered : safeItems;
  }, [mediaMode, safeItems]);

  const galleryStats = useMemo(() => {
    const videos = safeItems.filter((item) => item.type === "video").length;
    const images = safeItems.filter((item) => item.type === "image").length;
    return { videos, images };
  }, [safeItems]);

  const selectItem = (item: HamrahiMediaItem, direction: "next" | "prev" = "next") => {
    const nextIndex = safeItems.findIndex((media) => media.id === item.id);
    if (nextIndex >= 0) {
      setSlideDirection(direction);
      setActiveIndex(nextIndex);
      setMediaMode(item.type);
    }
  };

  const switchMode = (mode: "image" | "video") => {
    setMediaMode(mode);
    const firstItem = safeItems.find((item) => item.type === mode);
    if (firstItem) selectItem(firstItem, mode === "video" ? "prev" : "next");
  };

  const currentVisibleIndex = visibleItems.findIndex((item) => item.id === activeItem.id);
  const normalizedVisibleIndex = currentVisibleIndex >= 0 ? currentVisibleIndex : 0;

  // RTL visual order:
  // index 0 is shown on the right, higher indexes move visually to the left.
  const canGoRight = normalizedVisibleIndex > 0;
  const canGoLeft = normalizedVisibleIndex < visibleItems.length - 1;

  const goToPrevious = () => {
    if (!canGoRight) return;
    const previousItem = visibleItems[normalizedVisibleIndex - 1];
    if (previousItem) selectItem(previousItem, "prev");
  };

  const goToNext = () => {
    if (!canGoLeft) return;
    const nextItem = visibleItems[normalizedVisibleIndex + 1];
    if (nextItem) selectItem(nextItem, "next");
  };

  return (
    <div className="h-full overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.035)] sm:rounded-[1.65rem]" dir="rtl">
      <div className="flex flex-col gap-3 px-3 pb-3 pt-3 md:flex-row md:items-center md:justify-between sm:px-4 sm:pt-4">
        <div className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-xs font-black text-violet-700 ring-1 ring-violet-100 sm:w-fit sm:justify-start">
          <Upload className="h-4 w-4" />
          آماده دریافت {galleryStats.images} عکس و {galleryStats.videos} ویدیو
        </div>

        <div className="relative flex w-full rounded-full border border-violet-100 bg-white p-1 text-xs font-black text-slate-500 shadow-sm sm:w-fit">
          <button
            type="button"
            onClick={() => switchMode("image")}
            className={cn(
              "ravaj-media-switch relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 transition duration-300 sm:min-w-24 sm:flex-none sm:px-4",
              mediaMode === "image" ? "text-white" : "text-slate-500 hover:text-violet-700",
            )}
          >
            <ImageIcon className="h-4 w-4" /> تصاویر
          </button>
          <button
            type="button"
            onClick={() => switchMode("video")}
            className={cn(
              "ravaj-media-switch relative z-10 inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 transition duration-300 sm:min-w-24 sm:flex-none sm:px-4",
              mediaMode === "video" ? "text-white" : "text-slate-500 hover:text-violet-700",
            )}
          >
            <Video className="h-4 w-4" /> ویدیو
          </button>
          <span
            className={cn(
              "ravaj-media-switch-indicator absolute top-1 h-[calc(100%-8px)] w-[calc(50%-4px)] rounded-full bg-violet-700 shadow-[0_8px_18px_rgba(109,40,217,0.16)] transition-transform duration-300 ease-out sm:w-24",
              mediaMode === "image" ? "right-1 translate-x-0" : "right-[calc(50%+0px)] translate-x-0 sm:right-[calc(6rem+4px)]",
            )}
          />
        </div>
      </div>

      <div className="relative mx-3 overflow-hidden rounded-[1.15rem] bg-slate-950 text-white shadow-[0_8px_22px_rgba(15,23,42,0.07)] sm:mx-4 sm:rounded-[1.45rem]">
        <div className="group/media relative h-[240px] overflow-hidden bg-slate-950 min-[430px]:h-[300px] sm:h-[380px] md:h-[430px] lg:h-[480px] 2xl:h-[570px]">
          {activeSrc ? (
            isVideo ? (
              <video
                key={`video-${activeItem.id}`}
                className={cn("ravaj-media-frame h-full w-full object-cover object-center", slideDirection === "next" ? "from-next" : "from-prev")}
                controls
                playsInline
                preload="metadata"
                poster={activePoster || undefined}
              >
                <source src={activeSrc} />
                مرورگر شما از نمایش ویدیو پشتیبانی نمی‌کند.
              </video>
            ) : (
              <img
                key={`image-${activeItem.id}`}
                src={activeSrc}
                alt={activeItem.alt}
                className={cn("ravaj-media-frame h-full w-full object-cover object-center", slideDirection === "next" ? "from-next" : "from-prev")}
              />
            )
          ) : (
            <div className="h-full w-full">
              <DashboardPlaceholder />
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.12),transparent_36%),linear-gradient(to_top,rgba(15,23,42,0.42),transparent_34%)] opacity-0 transition-opacity duration-300 group-hover/media:opacity-100" />

          {isVideo ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition duration-300 group-hover/media:opacity-100">
              <span className="grid h-20 w-20 place-items-center rounded-full bg-white/92 text-violet-700 shadow-[0_10px_24px_rgba(15,23,42,0.14)] backdrop-blur">
                <Play className="mr-1 h-9 w-9 fill-current" />
              </span>
            </div>
          ) : null}

          {/* RTL carousel navigation:
              In a right-to-left gallery, the next item is visually on the left,
              and the previous item is visually on the right. Controls are removed at boundaries. */}
          {canGoLeft ? (
            <button
              type="button"
              onClick={goToNext}
              className="absolute left-3 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/30 bg-white/92 text-violet-700 opacity-100 shadow-[0_8px_20px_rgba(15,23,42,0.10)] backdrop-blur transition duration-300 hover:scale-105 hover:bg-white sm:left-4 sm:h-11 sm:w-11"
              aria-label="بعدی"
              title="بعدی"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : null}
          {canGoRight ? (
            <button
              type="button"
              onClick={goToPrevious}
              className="absolute right-3 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/30 bg-white/92 text-violet-700 opacity-100 shadow-[0_8px_20px_rgba(15,23,42,0.10)] backdrop-blur transition duration-300 hover:scale-105 hover:bg-white sm:right-4 sm:h-11 sm:w-11"
              aria-label="قبلی"
              title="قبلی"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          ) : null}

          {activeItem.duration ? <span className="absolute bottom-5 right-5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">{activeItem.duration}</span> : null}
          <span className="absolute left-3 top-3 max-w-[70%] truncate rounded-full bg-white/92 px-3 py-1.5 text-[11px] font-black text-violet-700 shadow-sm backdrop-blur sm:left-5 sm:top-5 sm:px-4 sm:py-2 sm:text-xs">{activeItem.title}</span>
        </div>
      </div>

      <div className="relative px-3 pb-4 pt-4 sm:px-4">
        <div className="ravaj-media-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-1 pb-4" dir="rtl">
          {visibleItems.map((item) => {
            const originalIndex = safeItems.findIndex((media) => media.id === item.id);
            const active = item.id === activeItem.id;
            const thumbSrc = item.poster?.trim() || item.src?.trim();
            return (
              <button
                type="button"
                key={item.id}
                // In RTL visual order, higher index items sit toward the left, so this keeps the slide animation natural.
                onClick={() => selectItem(item, originalIndex > activeIndex ? "next" : "prev")}
                className={cn(
                  "ravaj-media-thumb group/thumb relative aspect-[16/10] w-28 snap-start shrink-0 overflow-hidden rounded-xl border bg-violet-50 transition-all duration-300 min-[430px]:w-36 sm:w-44 sm:rounded-2xl lg:w-52",
                  active
                    ? "border-violet-600 shadow-[0_8px_18px_rgba(109,40,217,0.10)] ring-2 ring-violet-100"
                    : "border-violet-100 opacity-80 hover:-translate-y-0.5 hover:border-violet-300 hover:opacity-100 hover:shadow-[0_6px_16px_rgba(76,29,149,0.08)]",
                )}
                aria-label={item.title}
              >
                {thumbSrc ? <img src={thumbSrc} alt={item.alt} className="h-full w-full object-cover object-center transition duration-500 group-hover/thumb:scale-110" /> : <DashboardPlaceholder compact />}
                <span className="absolute inset-0 bg-gradient-to-t from-slate-950/42 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover/thumb:opacity-100" />
                {item.type === "video" ? (
                  <span className="absolute inset-0 grid place-items-center bg-violet-950/16 text-white">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-violet-700 shadow-sm transition duration-300 group-hover/thumb:scale-110">
                      <Play className="mr-0.5 h-4 w-4 fill-current" />
                    </span>
                  </span>
                ) : null}
                <span className="absolute bottom-2 right-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-black text-violet-700 opacity-0 shadow-sm backdrop-blur transition group-hover/thumb:opacity-100">{item.title}</span>
              </button>
            );
          })}
        </div>

        {/* Dots follow RTL visual order: first media dot starts from the right. */}
        <div className="mt-4 flex items-center justify-center gap-2" dir="rtl">
          {visibleItems.map((item) => (
            <button
              type="button"
              key={`dot-${item.id}`}
              onClick={() => {
                const dotIndex = visibleItems.findIndex((media) => media.id === item.id);
                selectItem(item, dotIndex > normalizedVisibleIndex ? "next" : "prev");
              }}
              aria-label={`رفتن به ${item.title}`}
              className={cn(
                "h-2.5 cursor-pointer rounded-full transition-all duration-300",
                item.id === activeItem.id ? "w-8 bg-violet-700" : "w-2.5 bg-violet-200 hover:bg-violet-400",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function HeroSummary({ onShare }: { onShare: () => void }) {
  const [saved, setSaved] = useState(false);

  return (
    <div className="flex h-full flex-col rounded-[1.35rem] border border-slate-200/75 bg-white p-4 shadow-[0_12px_34px_rgba(15,23,42,0.045)] sm:rounded-[1.65rem] sm:p-5 sm:shadow-[0_18px_50px_rgba(15,23,42,0.055)]" dir="rtl">
      <div className="mb-4 flex flex-wrap items-center justify-start gap-2 sm:mb-5">
        <Pill tone="emerald"><CheckCircle2 className="h-3.5 w-3.5" /> دعوت فعال</Pill>
        <Pill tone="violet">SaaS</Pill>
        <Pill tone="orange">ابزار فروش</Pill>
      </div>

      <h1 className="text-right text-[1.55rem] font-black leading-[1.45] tracking-tight text-slate-950 sm:text-2xl md:text-3xl xl:text-[2.45rem] 2xl:text-[2.55rem]">
        ابزار مدیریت سفارش اینستاگرام
      </h1>
      <p className="mt-4 text-right text-sm leading-8 text-slate-600 xl:text-base">
        ابزار هوشمند مدیریت سفارش‌ها، پیام‌ها و مشتریان اینستاگرام برای کسب‌وکارهای آنلاین.
      </p>

      <div className="mt-5 flex flex-col items-start gap-3 rounded-2xl border border-violet-100 bg-violet-50/55 p-3 min-[430px]:flex-row min-[430px]:items-center min-[430px]:justify-between">
        <div className="flex items-center gap-3">
          <Avatar label="ع" />
          <div className="text-right">
            <div className="flex items-center gap-1.5 text-sm font-black text-slate-900">
              علی محمدی
              <CheckCircle2 className="h-4 w-4 text-sky-500" />
            </div>
            <p className="mt-1 text-xs text-slate-500">توسعه‌دهنده محصول</p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-700 shadow-sm">تأییدشده</span>
      </div>

      <div className="mt-6 space-y-3">
        <AnimatedButton icon={Heart} className="w-full" active>
          همراهی با این ایده
        </AnimatedButton>
        <div className="grid gap-3 sm:grid-cols-2">
          <AnimatedButton icon={Bookmark} variant={saved ? "soft" : "ghost"} onClick={() => setSaved((value) => !value)} className="w-full">
            {saved ? "ذخیره شد" : "ذخیره"}
          </AnimatedButton>
          <AnimatedButton icon={Share2} variant="ghost" onClick={onShare} className="w-full">
            اشتراک‌گذاری
          </AnimatedButton>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-violet-100 bg-white p-3 sm:p-4">
        <h3 className="mb-3 flex items-center gap-2 text-right text-sm font-black text-slate-900">
          <ShieldCheck className="h-5 w-5 text-violet-600" />
          قبل از همراهی بدان
        </h3>
        <ul className="space-y-2 text-right text-xs leading-6 text-slate-600">
          {["پرداخت امن و بدون کارمزد", "در صورت عدم تحقق هدف، بازگشت وجه", "به‌روزرسانی منظم و شفاف"].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-violet-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

    </div>
  );
}

function ProgressStrip() {
  const recentSupporters = ["س", "ح", "م", "ع", "ن"];
  const quickStats = [
    { value: "۳۵۲ همراه", label: "تا امروز" },
    { value: "۱۲ روز", label: "مانده تا پایان" },
    { value: "۲٬۵۳۹٬۰۰۰ تومان", label: "میانگین همراهی" },
  ];

  return (
    <SectionCard className="overflow-hidden p-0" dir="rtl">
      <div className="relative p-4 sm:p-5 md:p-6 lg:p-7">
        <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-violet-200 to-transparent" />
        <div className="grid gap-4 sm:gap-5 xl:grid-cols-[1fr_300px] xl:items-stretch xl:gap-6">
          <div className="min-w-0">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="text-right">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-700">
                  <TrendingUp className="h-4 w-4" />
                  وضعیت همراهی این ایده
                </div>
                <h3 className="mt-3 text-xl font-black text-slate-950 md:text-2xl">
                  ۷۴٪ مسیر همراهی تکمیل شده
                </h3>
                <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">
                  ۸۹۲٬۰۰۰٬۰۰۰ تومان از هدف ۱٬۲۰۰٬۰۰۰٬۰۰۰ تومان جمع‌آوری شده است.
                </p>
              </div>

              <div className="flex w-full items-center gap-3 rounded-3xl border border-violet-100 bg-white px-4 py-3 shadow-[0_10px_28px_rgba(109,40,217,0.06)] md:w-auto">
                <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-[conic-gradient(#6d28d9_0_74%,#ede9fe_74%_100%)]">
                  <div className="grid h-12 w-12 place-items-center rounded-full bg-white text-center">
                    <span className="text-lg font-black text-slate-950">۷۴٪</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-400">تکمیل شده</p>
                  <p className="mt-1 text-sm font-black text-slate-900">تا هدف بعدی نزدیکیم</p>
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex h-3 overflow-hidden rounded-full bg-violet-100" dir="rtl" aria-label="۷۴ درصد پیشرفت">
                <div className="h-full w-[74%] rounded-full bg-violet-700 shadow-[0_8px_22px_rgba(109,40,217,0.24)]" />
              </div>
              <div className="mt-3 flex flex-col gap-2 text-xs font-bold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>شروع مسیر: اعتبارسنجی و جذب همراه</span>
                <span className="text-violet-700">گام بعدی: انتشار نسخه بتا عمومی</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-4 rounded-3xl border border-violet-100 bg-white/70 p-3 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-3 xl:flex xl:flex-wrap xl:items-center xl:gap-x-5 xl:gap-y-3">
                {quickStats.map((stat, index) => (
                  <div key={stat.label} className="flex items-center gap-4">
                    {index !== 0 ? <span className="hidden h-8 w-px bg-violet-100 sm:block" /> : null}
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-950">{stat.value}</p>
                      <p className="mt-1 text-xs font-bold text-slate-400">{stat.label}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex w-full items-center justify-between gap-3 rounded-2xl bg-violet-50 px-3 py-2 xl:w-auto xl:justify-start">
                <span className="text-xs font-extrabold text-violet-700">آخرین همراه‌ها</span>
                <div className="flex -space-x-2 space-x-reverse">
                  {recentSupporters.map((avatar) => (
                    <Avatar key={avatar} label={avatar} className="h-8 w-8 border-2 border-white text-[11px]" />
                  ))}
                  <span className="grid h-8 min-w-8 place-items-center rounded-full border-2 border-white bg-white px-2 text-[10px] font-black text-violet-700">
                    +۱۵
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-violet-100 bg-violet-50/70 p-4 text-right sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-slate-500">گام بعدی</p>
                <h4 className="mt-2 text-lg font-black text-slate-950">انتشار نسخه بتا عمومی</h4>
                <p className="mt-3 text-sm font-semibold leading-7 text-slate-500">
                  با رسیدن به هدف مالی، دسترسی نسخه بتا برای همراهان فعال می‌شود.
                </p>
              </div>
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-[0_10px_24px_rgba(109,40,217,0.08)]">
                <Target className="h-6 w-6" />
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-white/80 bg-white p-3">
              <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
                <span>مانده تا گام بعدی</span>
                <span className="text-violet-700">۳۰۸٬۰۰۰٬۰۰۰ تومان</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-violet-100" dir="rtl">
                <div className="h-full w-[74%] rounded-full bg-violet-600" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function Tabs({ activeTab, onTabClick }: { activeTab: string; onTabClick: (id: string) => void }) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = Math.max(tabItems.findIndex((item) => item.id === activeTab), 0);
    let nextIndex = currentIndex;

    // RTL: ArrowLeft moves visually forward; ArrowRight moves visually backward.
    if (event.key === "ArrowLeft") nextIndex = Math.min(tabItems.length - 1, currentIndex + 1);
    if (event.key === "ArrowRight") nextIndex = Math.max(0, currentIndex - 1);
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = tabItems.length - 1;

    if (nextIndex !== currentIndex) {
      event.preventDefault();
      onTabClick(tabItems[nextIndex].id);
    }
  };

  return (
    <nav
      aria-label="بخش‌های صفحه همراهی"
      className="tabs-shell full-width-soft-tabs relative rounded-[1.35rem] border border-violet-100/70 bg-[#f7f3ff] p-1.5 shadow-[inset_4px_4px_10px_rgba(76,29,149,0.045),inset_-4px_-4px_10px_rgba(255,255,255,0.92),0_10px_28px_rgba(76,29,149,0.035)] sm:rounded-[1.65rem] md:p-2"
      dir="rtl"
    >
      <div
        role="tablist"
        aria-orientation="horizontal"
        onKeyDown={handleKeyDown}
        className="flex min-h-[58px] min-w-max items-stretch gap-1.5 overflow-visible px-1 py-1 sm:min-h-[62px] md:gap-2 xl:grid xl:w-full xl:min-w-0 xl:grid-cols-5"
      >
        {tabItems.map((item, index) => {
          const { id, title, icon: Icon } = item;
          const badge = "badge" in item ? item.badge : undefined;
          const active = activeTab === id;

          return (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="tab-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onTabClick(id)}
              className={cn(
                "tab-button group relative flex h-full min-w-[138px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[1.05rem] border px-3 py-2 text-xs font-black outline-none transition duration-300 sm:min-w-[156px] sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-sm lg:min-w-[168px] xl:w-full xl:min-w-0 xl:px-4",
                "focus-visible:ring-4 focus-visible:ring-violet-200",
                active
                  ? "active-tab-item border-white/90 bg-white text-violet-700 shadow-[4px_4px_10px_rgba(76,29,149,0.06),-4px_-4px_10px_rgba(255,255,255,0.9)]"
                  : "border-transparent bg-transparent text-slate-500 hover:-translate-y-0.5 hover:bg-white/55 hover:text-violet-700 hover:shadow-[3px_3px_8px_rgba(76,29,149,0.04),-3px_-3px_8px_rgba(255,255,255,0.78)]",
              )}
              style={{ animationDelay: `${index * 28}ms` }}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute inset-0 rounded-[1.05rem] opacity-0 transition duration-300",
                  active
                    ? "bg-[radial-gradient(circle_at_35%_15%,rgba(139,92,246,0.08),transparent_42%)] opacity-100"
                    : "group-hover:opacity-100 group-hover:bg-[radial-gradient(circle_at_35%_15%,rgba(139,92,246,0.06),transparent_46%)]",
                )}
              />

              <span
                className={cn(
                  "relative grid h-8 w-8 shrink-0 place-items-center rounded-xl transition duration-300",
                  active
                    ? "tab-active-icon bg-violet-50 text-violet-700"
                    : "bg-white/50 text-slate-500 group-hover:-rotate-3 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
                )}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>

              <span className="relative whitespace-nowrap">{title}</span>

              {badge ? (
                <span
                  className={cn(
                    "relative grid min-w-5 shrink-0 place-items-center rounded-full px-1.5 py-0.5 text-[10px] transition duration-300",
                    active
                      ? "bg-violet-100 text-violet-700"
                      : "bg-white/70 text-violet-600 group-hover:bg-violet-50",
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export type ProductKind = "physical" | "digital" | "service" | "nonPhysical" | "hybrid";

type ProductIntroTemplate = {
  kind: ProductKind;
  eyebrow: string;
  title: string;
  subtitle: string;
  bodyTitle: string;
  paragraphs: string[];
  focusTitle: string;
  focusPoints: string[];
  quickFacts: Array<{
    label: string;
    value: string;
    icon: LucideIcon;
  }>;
  highlights: Array<{
    title: string;
    text: string;
    icon: LucideIcon;
  }>;
  suitableFor: string[];
};

export const productKindLabels: Record<ProductKind, string> = {
  physical: "محصول فیزیکی",
  digital: "محصول دیجیتال",
  service: "خدمت",
  nonPhysical: "غیرفیزیکی",
  hybrid: "ترکیبی",
};

export const defaultProductIntroTemplate: ProductIntroTemplate = {
  kind: "hybrid",
  eyebrow: "متن معرفی سازنده",
  title: "معرفی محصول",
  subtitle: "این بخش قالب عمومی معرفی محصول است؛ برای محصول فیزیکی، دیجیتال، خدمت یا محصول غیرفیزیکی قابل استفاده است.",
  bodyTitle: "این محصول چیست و چرا ساخته شده؟",
  paragraphs: [
    "اینجا جایی است که سازنده با زبان خودش توضیح می‌دهد محصول چیست، چه مسئله‌ای را حل می‌کند و چرا ارزش همراهی دارد. متن می‌تواند برای یک کالای فیزیکی، یک ابزار دیجیتال، یک خدمت، دوره، تجربه یا هر نوع محصول دیگر نوشته شود.",
    "در این بخش بهتر است به‌جای توضیح‌های تبلیغاتی، داستان کوتاه محصول، نیاز اصلی کاربران، شیوه استفاده و نتیجه‌ای که کاربر دریافت می‌کند بیان شود. هدف این است که همراهان در چند پاراگراف کوتاه بفهمند دقیقاً با چه چیزی روبه‌رو هستند.",
    "این قالب طوری طراحی شده که تصویر اضافه یا باکس‌های زیاد لازم نداشته باشد. تمرکز اصلی روی متن معرفی، نکات مهم، روش دریافت یا استفاده و مخاطبان مناسب است.",
  ],
  focusTitle: "در متن معرفی بهتر است به این موارد اشاره شود:",
  focusPoints: [
    "محصول یا خدمت دقیقاً چه مشکلی را حل می‌کند.",
    "کاربر بعد از استفاده یا دریافت آن چه نتیجه‌ای می‌گیرد.",
    "تحویل، استفاده، فعال‌سازی یا ارسال محصول چگونه انجام می‌شود.",
  ],
  quickFacts: [
    { label: "نوع محصول", value: "فیزیکی، دیجیتال، خدمت یا ترکیبی", icon: PackageCheck },
    { label: "شیوه دریافت", value: "ارسال، دانلود، فعال‌سازی یا ارائه خدمت", icon: Upload },
    { label: "مخاطب هدف", value: "کاربرانی که این نیاز را دارند", icon: Users },
    { label: "ارزش اصلی", value: "حل مسئله مشخص با خروجی روشن", icon: Target },
  ],
  highlights: [
    { title: "مسئله", text: "نیازی که محصول برای حل آن ساخته شده", icon: Info },
    { title: "راه‌حل", text: "روش یا ویژگی اصلی محصول برای حل مسئله", icon: Sparkles },
    { title: "خروجی", text: "چیزی که کاربر در نهایت دریافت می‌کند", icon: CheckCircle2 },
  ],
  suitableFor: ["خریداران محصول", "کاربران اولیه", "تیم‌ها و کسب‌وکارها", "افرادی که این نیاز را دارند"],
};

function ProductIntro({ intro = defaultProductIntroTemplate }: { intro?: ProductIntroTemplate }) {

  return (
    <SectionCard id="intro" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right">
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">{intro.title}</h2>
          <p className="mt-3 text-sm leading-7 text-slate-500">{intro.subtitle}</p>
        </div>

        <div className="hidden w-fit items-center gap-2 rounded-full border border-violet-100 bg-white px-4 py-2 text-xs font-bold text-slate-500 lg:inline-flex">
          <Info className="h-4 w-4 text-violet-600" />
          معرفی آزاد و قابل تنظیم
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <article className="rounded-3xl border border-violet-100 bg-white px-4 py-5 text-right sm:px-5 sm:py-6 md:px-8 md:py-7">
          <div className="max-w-4xl">
            <h3 className="text-xl font-black leading-9 text-slate-950 md:text-2xl">{intro.bodyTitle}</h3>

            <div className="mt-5 space-y-4 text-sm leading-8 text-slate-600 md:text-[15px]">
              {intro.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            <div className="mt-7 border-t border-violet-100 pt-5">
              <p className="mb-3 text-sm font-black text-slate-950">{intro.focusTitle}</p>
              <div className="space-y-2.5">
                {intro.focusPoints.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-sm leading-7 text-slate-600">
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-violet-600" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>

        <aside className="rounded-3xl border border-violet-100 bg-violet-50/35 p-4 text-right">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-950">خلاصه قابل تنظیم</h3>
            <ListChecks className="h-4 w-4 text-violet-600" />
          </div>

          <div className="space-y-3">
            {intro.quickFacts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-2xl bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(76,29,149,0.06)]">
                <div className="mb-2 flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-black text-slate-950">{label}</p>
                </div>
                <p className="pr-[52px] text-xs leading-6 text-slate-500">{value}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {intro.highlights.map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-4 text-right">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-violet-700 shadow-sm">
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black text-slate-950">{title}</p>
              <p className="mt-1 text-xs leading-6 text-slate-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-3xl border border-violet-100 bg-white px-5 py-4 text-right">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <h3 className="text-base font-black text-slate-950">مناسب چه کسانی است؟</h3>
          <div className="flex flex-wrap gap-2">
            {intro.suitableFor.map((item) => (
              <span key={item} className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700">{item}</span>
            ))}
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function SupportPackages({ selectedPackage, onSelect }: { selectedPackage: string; onSelect: (id: string) => void }) {
  const [showAllGifts, setShowAllGifts] = useState(false);
  const [giftTab, setGiftTab] = useState<"all" | "starter" | "popular" | "vip">("all");

  const previewPackageIds = ["gold", "silver", "pro", "basic"];
  const previewPackages = previewPackageIds
    .map((id) => supportPackages.find((item) => item.id === id))
    .filter((item): item is SupportPackage => Boolean(item));
  const filteredPackages = giftTab === "all" ? supportPackages : supportPackages.filter((item) => item.category === giftTab);

  const giftTabs = [
    { id: "all", title: "همه پلن‌ها", count: supportPackages.length },
    { id: "starter", title: "شروع ساده", count: supportPackages.filter((item) => item.category === "starter").length },
    { id: "popular", title: "محبوب", count: supportPackages.filter((item) => item.category === "popular").length },
    { id: "vip", title: "ویژه", count: supportPackages.filter((item) => item.category === "vip").length },
  ] as const;

  return (
    <SectionCard id="gifts" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Gift className="h-4 w-4" />
            انتخاب سطح همراهی
          </span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">هدیه‌های همراهی</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">چهار پیشنهاد اصلی را سریع مقایسه کن؛ برای دیدن همه پلن‌ها، پنل کامل را باز کن.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 xl:gap-4">
        {previewPackages.map((item, index) => {
          const Icon = item.icon;
          const selected = selectedPackage === item.id;
          const highlighted = item.id === "silver";
          const t = toneClasses[item.tone];

          return (
            <article
              key={item.id}
              className={cn(
                "gift-preview-card group relative flex min-h-0 flex-col overflow-hidden rounded-3xl border bg-white p-4 text-right transition duration-300 hover:-translate-y-1 md:min-h-[320px] md:p-4 xl:min-h-[330px] xl:p-5",
                highlighted
                  ? "xl:-translate-y-2 border-violet-500 shadow-[0_22px_55px_rgba(124,58,237,0.16)]"
                  : "border-violet-100 hover:border-violet-200 hover:shadow-[0_18px_40px_rgba(76,29,149,0.08)]",
                item.badge && "pt-11 xl:pt-12",
                selected && "ring-2 ring-violet-400",
              )}
              style={{ animationDelay: `${index * 70}ms` }}
            >
              <div className="pointer-events-none absolute inset-0 opacity-0 transition duration-300 group-hover:opacity-100">
                <div className="absolute -left-16 -top-16 h-40 w-40 rounded-full bg-violet-100/70 blur-3xl" />
                <div className="absolute -bottom-20 right-5 h-44 w-44 rounded-full bg-fuchsia-100/60 blur-3xl" />
              </div>

              {item.badge ? (
                <div className="absolute inset-x-6 top-0 z-10 flex justify-center">
                  <span className="rounded-b-2xl bg-violet-700 px-4 py-1.5 text-[11px] font-black text-white shadow-[0_10px_20px_rgba(109,40,217,0.22)]">
                    {item.badge}
                  </span>
                </div>
              ) : null}

              <div className="relative mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-black text-slate-950 xl:text-xl">{item.title}</h3>
                  <p className="mt-2 text-lg font-black text-violet-700 lg:text-xl xl:text-2xl">{item.price}</p>
                </div>
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-full transition duration-300 group-hover:scale-110 group-hover:rotate-3 xl:h-14 xl:w-14",
                    highlighted ? "bg-violet-100 text-violet-700" : t.icon,
                  )}
                >
                  <Icon className="h-5 w-5 xl:h-7 xl:w-7" />
                </span>
              </div>

              <p className="relative mb-4 text-xs leading-6 text-slate-500">{item.shortDescription}</p>

              <ul className="relative grow space-y-2 text-xs leading-6 text-slate-600 xl:space-y-3 xl:text-sm xl:leading-7">
                {item.perks.map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              <AnimatedButton
                icon={PackageCheck}
                variant={selected || highlighted ? "solid" : "ghost"}
                active={selected}
                onClick={() => onSelect(item.id)}
                className="relative mt-6 w-full"
              >
                {selected ? "این هدیه انتخاب شده" : "انتخاب و ادامه"}
              </AnimatedButton>
            </article>
          );
        })}
      </div>

      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={() => setShowAllGifts((value) => !value)}
          className="gift-view-all-btn group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-5 py-3 text-sm font-black text-violet-700 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-100"
        >
          {showAllGifts ? "بستن همه هدیه‌ها" : "مشاهده همه هدیه‌ها"}
          <ChevronDown className={cn("h-4 w-4 transition duration-300 group-hover:translate-y-0.5", showAllGifts && "rotate-180")} />
        </button>
      </div>

      {showAllGifts ? (
        <div className="gift-all-panel mt-6 rounded-[1.75rem] border border-violet-100 bg-violet-50/45 p-3 md:p-4" dir="rtl">
          <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div className="text-right">
              <h3 className="text-lg font-black text-slate-950">همه پلن‌های همراهی</h3>
              <p className="mt-1 text-xs leading-6 text-slate-500">اینجا همه پلن‌ها را براساس نوع همراهی ببین و مقایسه کن.</p>
            </div>

            <div className="gift-tabs flex w-full gap-2 overflow-x-auto rounded-2xl bg-white p-1.5 md:w-auto">
              {giftTabs.map((tab) => {
                const active = giftTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setGiftTab(tab.id)}
                    className={cn(
                      "min-w-max cursor-pointer rounded-xl px-4 py-2 text-xs font-black transition duration-300",
                      active
                        ? "bg-violet-700 text-white shadow-[0_10px_22px_rgba(109,40,217,0.16)]"
                        : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
                    )}
                  >
                    {tab.title}
                    <span className={cn("mr-2 rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-white/18 text-white" : "bg-violet-100 text-violet-700")}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredPackages.map((item, index) => {
              const Icon = item.icon;
              const selected = selectedPackage === item.id;
              const t = toneClasses[item.tone];

              return (
                <article
                  key={item.id}
                  className={cn(
                    "gift-list-card group rounded-3xl border bg-white p-4 text-right transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_36px_rgba(76,29,149,0.08)]",
                    selected ? "border-violet-500 ring-2 ring-violet-200" : "border-violet-100",
                  )}
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-black text-slate-950">{item.title}</h4>
                        {item.badge ? <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-black text-violet-700">{item.badge}</span> : null}
                      </div>
                      <p className="mt-1 text-xl font-black text-violet-700">{item.price}</p>
                    </div>
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", t.icon)}>
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>

                  <p className="mb-3 text-xs leading-6 text-slate-500">{item.shortDescription}</p>

                  <div className="mb-4 rounded-2xl bg-violet-50/70 px-3 py-2 text-xs leading-6 text-slate-600">
                    <span className="font-black text-slate-950">زمان/روش دریافت: </span>
                    {item.delivery}
                  </div>

                  <ul className="space-y-2 text-xs leading-6 text-slate-600">
                    {item.perks.slice(0, 3).map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>

                  <AnimatedButton
                    icon={PackageCheck}
                    variant={selected ? "solid" : "ghost"}
                    active={selected}
                    onClick={() => onSelect(item.id)}
                    className="mt-4 w-full"
                  >
                    {selected ? "انتخاب شده" : "انتخاب این پلن"}
                  </AnimatedButton>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </SectionCard>
  );
}

function SupportersSection() {
  const [showAllSupporters, setShowAllSupporters] = useState(false);

  const supporterStats = [
    { value: "۳۵۲ نفر", label: "همراه فعال", icon: Users, tone: "violet" as Tone },
    { value: "۸۹۲٬۰۰۰٬۰۰۰ تومان", label: "مجموع همراهی", icon: CircleDollarSign, tone: "emerald" as Tone },
    { value: "۲٬۵۳۹٬۰۰۰ تومان", label: "میانگین همراهی", icon: BarChart3, tone: "sky" as Tone },
  ];

  const newestSupporter = supporters[0];

  return (
    <SectionCard id="supporters" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 max-w-3xl text-right">
        <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
          <Sparkles className="h-4 w-4" />
          جامعه همراهان
        </span>
        <h2 className="text-2xl font-black text-slate-950 md:text-3xl">همراهان این پروژه</h2>
        <p className="mt-2 text-sm leading-7 text-slate-500">
          این بخش باید حس اعتماد اجتماعی بدهد؛ یعنی کاربر ببیند آدم‌های واقعی همراه شده‌اند، مبلغ‌ها شفاف است و پروژه زنده جلو می‌رود.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {supporterStats.map(({ value, label, icon: Icon, tone }) => {
              const t = toneClasses[tone];
              return (
                <div
                  key={label}
                  className="supporter-stat-card group rounded-3xl border border-violet-100 bg-white p-4 text-right transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_18px_40px_rgba(76,29,149,0.08)]"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <span className={cn("grid h-11 w-11 place-items-center rounded-2xl border", t.soft, t.text, t.border)}>
                      <Icon className="h-5 w-5 transition duration-300 group-hover:scale-110" />
                    </span>
                    <span className="rounded-full bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-500">زنده</span>
                  </div>
                  <p className="text-lg font-black text-slate-950">{value}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">{label}</p>
                </div>
              );
            })}
          </div>

          <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white">
            <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/40 px-4 py-3 text-right sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-slate-950">
                  {showAllSupporters ? "همه همراهان" : "آخرین همراهی‌ها"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {showAllSupporters
                    ? "لیست کامل داخل همین کارت اسکرول می‌خورد."
                    : "چند همراه اول نمایش داده شده‌اند؛ انتهای لیست با محو شدن مشخص می‌کند ادامه دارد."}
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-violet-700">
                <TrendingUp className="h-3.5 w-3.5" />
                {supporters.length} همراه نمونه
              </span>
            </div>

            <div className="relative">
              <div
                className={cn(
                  "supporters-scroll divide-y divide-violet-50 scroll-smooth transition-[max-height] duration-500 ease-out",
                  showAllSupporters
                    ? "max-h-[560px] overflow-y-auto overscroll-contain"
                    : "max-h-[360px] overflow-hidden",
                )}
              >
                {supporters.map((supporter, index) => (
                  <div
                    key={supporter.name}
                    className="supporter-row group grid gap-3 bg-white px-3 py-4 text-right transition duration-300 hover:bg-violet-50/45 sm:px-4 lg:grid-cols-[minmax(0,1.35fr)_0.85fr_0.75fr_auto] lg:items-center"
                    style={{ animationDelay: `${index * 35}ms` }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Avatar label={supporter.avatar} className="transition duration-300 group-hover:scale-105" />
                        {index === 0 ? (
                          <span className="absolute -left-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-amber-400 text-[10px] text-white ring-2 ring-white">
                            <Star className="h-3 w-3 fill-current" />
                          </span>
                        ) : null}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-black text-slate-950">{supporter.name}</p>
                          {index === 0 ? (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-700">جدیدترین</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{supporter.role}</p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-violet-50/70 px-3 py-2 text-right">
                      <p className="text-[11px] font-bold text-slate-500">مبلغ همراهی</p>
                      <p className="mt-1 text-sm font-black text-violet-700">{supporter.amount}</p>
                    </div>

                    <div className="flex items-center gap-2 text-sm font-bold text-slate-500">
                      <Clock3 className="h-4 w-4 text-violet-500" />
                      {supporter.time}
                    </div>

                    <span
                      className={cn(
                        "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold",
                        supporter.visibility === "عمومی"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600",
                      )}
                    >
                      {supporter.visibility === "عمومی" ? <Globe2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {supporter.visibility}
                    </span>
                  </div>
                ))}
              </div>

              {!showAllSupporters ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-white via-white/92 to-transparent" />
              ) : null}
            </div>

            <div className="border-t border-violet-100 bg-white px-4 py-3 text-center">
              <button
                type="button"
                onClick={() => setShowAllSupporters((value) => !value)}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100"
              >
                {showAllSupporters ? "بستن لیست کامل همراهان" : "مشاهده همه همراهان"}
                <ChevronDown className={cn("h-4 w-4 transition", showAllSupporters && "rotate-180")} />
              </button>
            </div>
          </div>
        </div>

        <aside className="self-start overflow-hidden rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-[0_16px_38px_rgba(76,29,149,0.055)]">
          <div className="rounded-3xl bg-violet-50/70 p-4">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-700">
                <Sparkles className="h-3.5 w-3.5" />
                آخرین همراه
              </span>
              <span className="text-xs font-bold text-slate-500">{newestSupporter.time}</span>
            </div>

            <div className="flex items-center gap-3">
              <Avatar label={newestSupporter.avatar} className="h-12 w-12 text-base" />
              <div>
                <p className="text-base font-black text-slate-950">{newestSupporter.name}</p>
                <p className="mt-1 text-xs text-slate-500">{newestSupporter.role}</p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-white p-4">
              <p className="text-xs font-bold text-slate-500">مبلغ همراهی ثبت‌شده</p>
              <p className="mt-2 text-xl font-black text-violet-700">{newestSupporter.amount}</p>
            </div>
          </div>

          <div className="mt-4 rounded-3xl border border-violet-100 bg-white p-4">
            <p className="text-sm font-black text-slate-950">نشانه اعتماد اجتماعی</p>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              نمایش همراهان، مبلغ‌ها و زمان همراهی کمک می‌کند کاربر حس کند پروژه واقعی، فعال و قابل اعتماد است.
            </p>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="flex -space-x-3 space-x-reverse">
                {supporters.slice(0, 5).map((supporter) => (
                  <Avatar key={supporter.name} label={supporter.avatar} className="h-9 w-9 text-xs ring-2" />
                ))}
              </div>
              <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">+۳۴۷ نفر</span>
            </div>
          </div>
        </aside>
      </div>
    </SectionCard>
  );
}

function RoadmapSection() {
  const completedCount = roadmap.filter((item) => item.status === "done").length;
  const activeIndex = Math.max(roadmap.findIndex((item) => item.status === "active"), completedCount);
  const progressPercent = roadmap.length > 1 ? Math.round((activeIndex / (roadmap.length - 1)) * 100) : 100;

  const statusMeta: Record<RoadmapItem["status"], { label: string; classes: string; dot: string }> = {
    done: {
      label: "تکمیل شده",
      classes: "bg-emerald-50 text-emerald-700 border-emerald-100",
      dot: "bg-emerald-500",
    },
    active: {
      label: "در حال انجام",
      classes: "bg-violet-50 text-violet-700 border-violet-100",
      dot: "bg-violet-600",
    },
    next: {
      label: "مرحله بعد",
      classes: "bg-amber-50 text-amber-700 border-amber-100",
      dot: "bg-amber-500",
    },
    locked: {
      label: "در برنامه",
      classes: "bg-slate-50 text-slate-500 border-slate-100",
      dot: "bg-slate-300",
    },
  };

  return (
    <SectionCard id="roadmap" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Rocket className="h-4 w-4" />
            قالب مسیر ساخت
          </span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">مسیر ساخت و برنامه آینده</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">
            این قالب برای هر نوع محصول طراحی شده؛ فیزیکی، دیجیتال، خدمت یا محصول غیرفیزیکی. تعداد مراحل می‌تواند کم یا زیاد باشد و لیست به‌صورت افقی اسکرول می‌شود.
          </p>
        </div>

        <div className="w-full rounded-3xl border border-violet-100 bg-violet-50/45 p-4 lg:w-[360px]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <span className="text-xs font-black text-slate-500">پیشرفت مسیر</span>
            <span className="text-lg font-black text-violet-700">{progressPercent}٪</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white" dir="rtl">
            <div
              className="roadmap-progress h-full rounded-full bg-violet-700"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-xs font-bold text-slate-500">
            <span>{completedCount} مرحله تکمیل شده</span>
            <span>{roadmap.length} مرحله کل مسیر</span>
          </div>
        </div>
      </div>

      <div className="roadmap-shell relative overflow-hidden rounded-[2rem] border border-violet-100 bg-violet-50/35 p-4">
        <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-12 bg-gradient-to-l from-violet-50/95 to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-12 bg-gradient-to-r from-violet-50/95 to-transparent" />

        <div className="roadmap-track overflow-x-auto overflow-y-visible pb-3 pt-1" dir="rtl">
          <div className="relative flex min-w-max items-stretch gap-4 px-2">
            <span className="absolute right-10 left-10 top-[42px] h-1 rounded-full bg-white" />
            <span
              className="roadmap-flow-line absolute right-10 top-[42px] h-1 rounded-full bg-violet-300"
              style={{ width: `calc(${progressPercent}% - 2.5rem)` }}
            />

            {roadmap.map((item, index) => {
              const Icon = item.icon;
              const meta = statusMeta[item.status];
              const done = item.status === "done";
              const active = item.status === "active";
              const locked = item.status === "locked";

              return (
                <article
                  key={`${item.title}-${index}`}
                  className={cn(
                    "roadmap-stage-card group relative z-10 flex w-[220px] shrink-0 flex-col rounded-[1.25rem] border bg-white p-3 text-right transition-[border-color,box-shadow,background-color] duration-300 sm:w-[238px] sm:rounded-[1.35rem] sm:p-3.5",
                    active
                      ? "border-violet-300 bg-violet-50/35 shadow-[0_10px_24px_rgba(109,40,217,0.09)]"
                      : "border-violet-100 hover:border-violet-200 hover:bg-violet-50/25 hover:shadow-[0_8px_20px_rgba(76,29,149,0.055)]",
                    locked && "opacity-90",
                  )}
                  style={{ animationDelay: `${index * 70}ms` }}
                >
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div
                      className={cn(
                        "roadmap-stage-icon grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-[background-color,color,box-shadow] duration-300",
                        done
                          ? "bg-emerald-100 text-emerald-700"
                          : active
                            ? "bg-violet-700 text-white shadow-[0_14px_26px_rgba(109,40,217,0.24)]"
                            : locked
                              ? "bg-slate-100 text-slate-400"
                              : "bg-amber-100 text-amber-700",
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="text-left" dir="ltr">
                      <span className="text-xs font-black text-slate-400">#{String(index + 1).padStart(2, "0")}</span>
                    </div>
                  </div>

                  <span className={cn("mb-3 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-black", meta.classes)}>
                    <span className={cn("h-2 w-2 rounded-full", meta.dot)} />
                    {meta.label}
                  </span>

                  <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
                  <p className="mt-2 min-h-[42px] text-xs leading-6 text-slate-500">{item.description}</p>

                  <div className="mt-3 rounded-2xl bg-violet-50/70 p-3">
                    <p className="text-[11px] font-black text-slate-500">خروجی این مرحله</p>
                    <p className="mt-1 text-xs font-black leading-6 text-slate-800">{item.deliverable}</p>
                  </div>

                  <div className="mt-auto pt-3">
                    <div className="flex items-center justify-between gap-3 border-t border-violet-50 pt-3">
                      <span className="text-xs font-bold text-slate-500">{item.date}</span>
                      {locked ? (
                        <Lock className="h-4 w-4 text-slate-300" />
                      ) : active ? (
                        <span className="inline-flex items-center gap-1 text-xs font-black text-violet-700">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-violet-600" />
                          فعال
                        </span>
                      ) : (
                        <CheckCircle2 className={cn("h-4 w-4", done ? "text-emerald-500" : "text-amber-500")} />
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

    </SectionCard>
  );
}

function UpdatesSection() {
  const [showAllUpdates, setShowAllUpdates] = useState(false);
  const [openUpdate, setOpenUpdate] = useState<string | null>(updates[0]?.title ?? null);

  const featuredUpdate = updates[0];
  const feedUpdates = showAllUpdates ? updates.slice(1) : updates.slice(1, 3);

  const statusMeta: Record<UpdateItem["status"], { label: string; classes: string; dot: string }> = {
    done: {
      label: "انجام شد",
      classes: "bg-emerald-50 text-emerald-700 border-emerald-100",
      dot: "bg-emerald-500",
    },
    inProgress: {
      label: "در حال انجام",
      classes: "bg-violet-50 text-violet-700 border-violet-100",
      dot: "bg-violet-600",
    },
    important: {
      label: "مهم",
      classes: "bg-amber-50 text-amber-700 border-amber-100",
      dot: "bg-amber-500",
    },
  };

  return (
    <SectionCard id="updates" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Bell className="h-4 w-4" />
            گزارش زنده سازنده
          </span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">آخرین آپدیت‌ها</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">
            آپدیت‌ها باید مثل فید فعالیت پروژه باشند؛ کوتاه، قابل پیگیری و مناسب هر نوع محصول، از فیزیکی تا دیجیتال و خدمت.
          </p>
        </div>

        <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-violet-700 ring-1 ring-violet-100">
          <TrendingUp className="h-4 w-4" />
          {updates.length} گزارش ثبت شده
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[390px_minmax(0,1fr)] 2xl:grid-cols-[410px_minmax(0,1fr)]">
        <article className="update-feature-card relative overflow-hidden rounded-[1.5rem] border border-violet-200 bg-violet-700 p-4 text-right text-white sm:rounded-[1.75rem] sm:p-5">
          <div className="pointer-events-none absolute -left-16 -top-20 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 right-8 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl" />

          <div className="relative">
            <div className="mb-5 flex items-start justify-between gap-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/14 px-3 py-1.5 text-xs font-black text-white">
                <Sparkles className="h-4 w-4" />
                آخرین آپدیت
              </span>
              <span className="text-xs font-bold text-white/70">{featuredUpdate.relativeTime}</span>
            </div>

            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-black text-violet-700">
              <featuredUpdate.icon className="h-4 w-4" />
              {featuredUpdate.tag}
            </span>

            <h3 className="text-2xl font-black leading-10">{featuredUpdate.title}</h3>
            <p className="mt-3 text-sm leading-8 text-white/78">{featuredUpdate.description}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <div className="rounded-2xl bg-white/12 p-4">
                <p className="text-xs font-bold text-white/60">مرحله مرتبط</p>
                <p className="mt-1 text-sm font-black">{featuredUpdate.relatedStage}</p>
              </div>
              <div className="rounded-2xl bg-white/12 p-4">
                <p className="text-xs font-bold text-white/60">تاریخ گزارش</p>
                <p className="mt-1 text-sm font-black">{featuredUpdate.date}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpenUpdate(openUpdate === featuredUpdate.title ? null : featuredUpdate.title)}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-50"
            >
              {openUpdate === featuredUpdate.title ? "بستن جزئیات" : "مشاهده جزئیات"}
              <ChevronDown className={cn("h-4 w-4 transition", openUpdate === featuredUpdate.title && "rotate-180")} />
            </button>

            {openUpdate === featuredUpdate.title ? (
              <div className="update-detail mt-4 rounded-2xl bg-white p-4 text-slate-700">
                <p className="text-xs leading-7">{featuredUpdate.details}</p>
              </div>
            ) : null}
          </div>
        </article>

        <div className="overflow-hidden rounded-[1.75rem] border border-violet-100 bg-white">
          <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/45 px-4 py-3 text-right sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-black text-slate-950">فید آپدیت‌ها</p>
              <p className="mt-1 text-xs text-slate-500">گزارش‌های کوتاه از تصمیم‌ها، پیشرفت‌ها و تغییرات مسیر ساخت.</p>
            </div>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-violet-700">
              <Bell className="h-3.5 w-3.5" />
              فعالیت پروژه
            </span>
          </div>

          <div className="relative">
            <div className={cn("updates-feed divide-y divide-violet-50 transition-[max-height] duration-500", showAllUpdates ? "max-h-[480px] overflow-y-auto sm:max-h-[560px]" : "max-h-[320px] overflow-hidden sm:max-h-[355px]")}>
              {feedUpdates.map((item, index) => {
                const Icon = item.icon;
                const t = toneClasses[item.tone];
                const meta = statusMeta[item.status];
                const isOpen = openUpdate === item.title;

                return (
                  <article
                    key={item.title}
                    className="update-feed-row group relative grid gap-3 bg-white px-4 py-4 text-right transition duration-300 hover:bg-violet-50/35 md:grid-cols-[auto_minmax(0,1fr)]"
                    style={{ animationDelay: `${index * 65}ms` }}
                  >
                    <div className="relative hidden md:block">
                      <span className={cn("update-dot mt-2 grid h-11 w-11 place-items-center rounded-2xl border", t.soft, t.text, t.border)}>
                        <Icon className="h-5 w-5 transition duration-300 group-hover:-rotate-6 group-hover:scale-105" />
                      </span>
                    </div>

                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-black", meta.classes)}>
                            <span className={cn("h-2 w-2 rounded-full", meta.dot, index === 0 && !showAllUpdates && "animate-pulse")} />
                            {meta.label}
                          </span>
                          <span className={cn("rounded-full px-3 py-1 text-[11px] font-black", t.soft, t.text)}>{item.tag}</span>
                        </div>
                        <span className="text-xs font-bold text-slate-400">{item.relativeTime}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setOpenUpdate(isOpen ? null : item.title)}
                        className="group/title flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl p-0 text-right"
                      >
                        <div>
                          <h3 className="text-base font-black text-slate-950 transition group-hover/title:text-violet-700">{item.title}</h3>
                          <p className="mt-2 text-sm leading-7 text-slate-600">{item.description}</p>
                        </div>
                        <ChevronDown className={cn("mt-1 h-5 w-5 shrink-0 text-violet-500 transition", isOpen && "rotate-180")} />
                      </button>

                      <div className="mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-slate-50 px-3 py-1.5 font-bold text-slate-500">مرحله: {item.relatedStage}</span>
                        <span className="rounded-full bg-slate-50 px-3 py-1.5 font-bold text-slate-500">{item.date}</span>
                      </div>

                      {isOpen ? (
                        <div className="update-detail mt-3 rounded-2xl bg-violet-50/70 p-4">
                          <p className="text-xs leading-7 text-slate-600">{item.details}</p>
                        </div>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>

            {!showAllUpdates ? <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/90 to-transparent" /> : null}
          </div>

          <div className="border-t border-violet-100 bg-white px-4 py-3 text-center">
            <button
              type="button"
              onClick={() => setShowAllUpdates((value) => !value)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100"
            >
              {showAllUpdates ? "نمایش کمتر آپدیت‌ها" : "مشاهده همه آپدیت‌ها"}
              <ChevronDown className={cn("h-4 w-4 transition", showAllUpdates && "rotate-180")} />
            </button>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function DiscussionCard({
  comment,
  repliesOpen,
  replyOpen,
  replyText,
  onReplyTextChange,
  onSubmitReply,
  onCancelReply,
  onToggleLike,
  onToggleReplying,
  onToggleReplies,
}: {
  comment: DiscussionItem;
  repliesOpen: boolean;
  replyOpen: boolean;
  replyText: string;
  onReplyTextChange: (value: string) => void;
  onSubmitReply: (commentId: number) => void;
  onCancelReply: () => void;
  onToggleLike: (commentId: number, replyId?: number) => void;
  onToggleReplying: (commentId: number) => void;
  onToggleReplies: (commentId: number) => void;
}) {
  return (
    <article className="discussion-card group/comment rounded-3xl border border-violet-100 bg-white p-4 text-right transition duration-300 hover:border-violet-200 hover:bg-violet-50/25 hover:shadow-[0_14px_34px_rgba(76,29,149,0.06)]">
      <div className="flex items-start gap-3">
        <Avatar label={comment.avatar} className="h-10 w-10 bg-violet-700 text-sm shadow-lg shadow-violet-100 transition duration-300 group-hover/comment:scale-105" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-black text-slate-950 transition group-hover/comment:text-violet-700">{comment.name}</h3>
            <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black ring-1", discussionTagClasses(comment.badge))}>{comment.badge}</span>
            <span className="text-[11px] font-bold text-slate-400">{comment.time}</span>
          </div>

          <p className="mt-2 text-sm leading-7 text-slate-600">{comment.text}</p>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-black text-slate-400">
            <button
              type="button"
              onClick={() => onToggleLike(comment.id)}
              className={cn("comment-action inline-flex cursor-pointer items-center gap-1.5 transition hover:text-violet-700", comment.liked && "text-rose-500 hover:text-rose-600")}
            >
              <Heart className={cn("h-4 w-4 transition-transform duration-300 hover:scale-110", comment.liked && "fill-current")} />
              {toPersianDigits(comment.likes)}
            </button>

            <button
              type="button"
              onClick={() => onToggleReplying(comment.id)}
              className="comment-action inline-flex cursor-pointer items-center gap-1.5 transition hover:text-violet-700"
            >
              <MessageCircle className="h-4 w-4" />
              پاسخ
            </button>

            {comment.replies.length > 0 ? (
              <button
                type="button"
                onClick={() => onToggleReplies(comment.id)}
                className="comment-action inline-flex cursor-pointer items-center gap-1.5 transition hover:text-violet-700"
              >
                {repliesOpen ? "بستن پاسخ‌ها" : `مشاهده ${toPersianDigits(comment.replies.length)} پاسخ`}
              </button>
            ) : null}
          </div>

          {replyOpen ? (
            <div className="discussion-detail mt-3 rounded-2xl border border-violet-100 bg-violet-50/45 p-3">
              <textarea
                value={replyText}
                onChange={(event) => onReplyTextChange(event.target.value)}
                placeholder={`پاسخ به ${comment.name}...`}
                rows={2}
                className="w-full resize-none rounded-xl border border-violet-100 bg-white px-3 py-2 text-xs font-bold leading-6 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/70"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button type="button" onClick={onCancelReply} className="rounded-xl px-3 py-2 text-xs font-black text-slate-400 transition hover:text-slate-600">
                  لغو
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitReply(comment.id)}
                  disabled={!replyText.trim()}
                  className="rounded-xl bg-violet-600 px-3 py-2 text-xs font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  ارسال پاسخ
                </button>
              </div>
            </div>
          ) : null}

          {repliesOpen && comment.replies.length > 0 ? (
            <div className="discussion-detail mt-3 space-y-2 border-r-2 border-violet-100 pr-3">
              {comment.replies.map((reply) => (
                <div key={reply.id} className="rounded-2xl bg-slate-50/80 p-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-white text-xs font-black text-violet-700 ring-1 ring-violet-100">{reply.avatar}</span>
                    <span className="text-xs font-black text-slate-950">{reply.name}</span>
                    <span className="text-[10px] font-bold text-slate-400">{reply.time}</span>
                  </div>
                  <p className="mt-2 text-xs font-bold leading-6 text-slate-600">{reply.text}</p>
                  <button
                    type="button"
                    onClick={() => onToggleLike(comment.id, reply.id)}
                    className={cn("mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-black text-slate-400 transition hover:text-violet-700", reply.liked && "text-rose-500 hover:text-rose-600")}
                  >
                    <Heart className={cn("h-3.5 w-3.5", reply.liked && "fill-current")} />
                    {toPersianDigits(reply.likes)}
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function DiscussionsSection() {
  const [discussionItems, setDiscussionItems] = useState<DiscussionItem[]>(discussionComments);
  const [selectedTag, setSelectedTag] = useState<DiscussionTag | "همه">("همه");
  const [sortMode, setSortMode] = useState<DiscussionSort>("newest");
  const [showAllDiscussions, setShowAllDiscussions] = useState(false);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [newCommentTag, setNewCommentTag] = useState<DiscussionTag>("تجربه مشابه");
  const [replyingToId, setReplyingToId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [openReplyIds, setOpenReplyIds] = useState<number[]>([]);

  const filteredDiscussions = useMemo(() => {
    const filtered = selectedTag === "همه" ? discussionItems : discussionItems.filter((item) => item.badge === selectedTag);

    return [...filtered].sort((a, b) => {
      if (sortMode === "popular") return b.likes - a.likes;
      if (sortMode === "answered") return b.replies.length - a.replies.length;
      return b.id - a.id;
    });
  }, [discussionItems, selectedTag, sortMode]);

  const visibleDiscussions = showAllDiscussions ? filteredDiscussions : filteredDiscussions.slice(0, 3);
  const remainingCount = Math.max(filteredDiscussions.length - visibleDiscussions.length, 0);

  const handleSubmitComment = () => {
    const text = newCommentText.trim();
    if (!text) return;

    setDiscussionItems((current) => [
      {
        id: Date.now(),
        name: "شما",
        badge: newCommentTag,
        time: "همین حالا",
        avatar: "ش",
        text,
        likes: 0,
        replies: [],
      },
      ...current,
    ]);

    setNewCommentText("");
    setIsComposerOpen(false);
    setSelectedTag("همه");
    setSortMode("newest");
    setShowAllDiscussions(false);
  };

  const handleToggleLike = (commentId: number, replyId?: number) => {
    setDiscussionItems((current) =>
      current.map((comment) => {
        if (comment.id !== commentId) return comment;

        if (replyId) {
          return {
            ...comment,
            replies: comment.replies.map((reply) =>
              reply.id === replyId
                ? { ...reply, liked: !reply.liked, likes: Math.max(0, reply.likes + (reply.liked ? -1 : 1)) }
                : reply,
            ),
          };
        }

        return { ...comment, liked: !comment.liked, likes: Math.max(0, comment.likes + (comment.liked ? -1 : 1)) };
      }),
    );
  };

  const handleSubmitReply = (commentId: number) => {
    const text = replyText.trim();
    if (!text) return;

    setDiscussionItems((current) =>
      current.map((comment) =>
        comment.id === commentId
          ? {
              ...comment,
              replies: [
                ...comment.replies,
                {
                  id: Date.now(),
                  name: "شما",
                  avatar: "ش",
                  time: "همین حالا",
                  text,
                  likes: 0,
                },
              ],
            }
          : comment,
      ),
    );

    setReplyText("");
    setReplyingToId(null);
    setOpenReplyIds((current) => (current.includes(commentId) ? current : [...current, commentId]));
  };

  return (
    <SectionCard id="discussions" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-7 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="max-w-3xl text-right">
          <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <MessageCircle className="h-4 w-4" />
            نظرات و گفت‌وگوها
          </span>
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">نظرات و گفت‌وگوها</h2>
          <p className="mt-2 text-sm leading-7 text-slate-500">
            اینجا کاربران می‌توانند سؤال بپرسند، تجربه مشابه بنویسند، پیشنهاد بدهند یا درباره ریسک‌ها و هدیه‌ها گفت‌وگو کنند.
          </p>
        </div>

        <AnimatedButton icon={MessageCircle} variant="soft" onClick={() => setIsComposerOpen((value) => !value)} className="w-full lg:w-auto">
          {isComposerOpen ? "بستن فرم نظر" : "ثبت نظر جدید"}
        </AnimatedButton>
      </div>

      <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="rounded-3xl border border-violet-100 bg-violet-50/45 p-4 text-right">
            <p className="text-sm font-black text-slate-950">فیلتر گفت‌وگوها</p>
            <p className="mt-1 text-xs leading-6 text-slate-500">براساس نوع پیام یا میزان تعامل مرتب کن.</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {discussionTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1.5 text-xs font-black transition",
                    selectedTag === tag ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(109,40,217,0.16)]" : "bg-white text-slate-500 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  {tag}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-2">
              {[
                { id: "newest" as DiscussionSort, title: "جدیدترین" },
                { id: "popular" as DiscussionSort, title: "محبوب‌ترین" },
                { id: "answered" as DiscussionSort, title: "پاسخ‌دار" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSortMode(item.id)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-xs font-black transition",
                    sortMode === item.id ? "bg-white text-violet-700 ring-1 ring-violet-100" : "text-slate-500 hover:bg-white hover:text-violet-700",
                  )}
                >
                  {item.title}
                  <span className={cn("h-2 w-2 rounded-full", sortMode === item.id ? "bg-violet-700" : "bg-slate-300")} />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-violet-100 bg-white p-4 text-right">
            <p className="text-sm font-black text-slate-950">خلاصه گفت‌وگو</p>
            <div className="mt-4 grid gap-3">
              <div className="rounded-2xl bg-violet-50/70 p-3">
                <p className="text-xs font-bold text-slate-500">کل پیام‌ها</p>
                <p className="mt-1 text-lg font-black text-violet-700">{toPersianDigits(discussionItems.length)}</p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-3">
                <p className="text-xs font-bold text-slate-500">پاسخ‌های ثبت‌شده</p>
                <p className="mt-1 text-lg font-black text-emerald-700">{toPersianDigits(discussionItems.reduce((sum, item) => sum + item.replies.length, 0))}</p>
              </div>
            </div>
          </div>
        </aside>

        <div className="space-y-4">
          {isComposerOpen ? (
            <div className="discussion-detail rounded-3xl border border-violet-100 bg-violet-50/40 p-4">
              <div className="mb-3 flex flex-wrap gap-2">
                {discussionTags.filter((tag): tag is DiscussionTag => tag !== "همه").map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setNewCommentTag(tag)}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1.5 text-xs font-black ring-1 transition",
                      newCommentTag === tag ? "bg-violet-700 text-white ring-violet-700" : `${discussionTagClasses(tag)} bg-white/80`,
                    )}
                  >
                    {tag}
                  </button>
                ))}
              </div>
              <textarea
                value={newCommentText}
                onChange={(event) => setNewCommentText(event.target.value)}
                placeholder="نظر، سوال یا تجربه‌ات را بنویس..."
                rows={3}
                className="w-full resize-none rounded-2xl border border-violet-100 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/70"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setIsComposerOpen(false)} className="rounded-xl px-3 py-2 text-xs font-black text-slate-400 transition hover:text-slate-600">
                  لغو
                </button>
                <button
                  type="button"
                  onClick={handleSubmitComment}
                  disabled={!newCommentText.trim()}
                  className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  ارسال نظر
                </button>
              </div>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white">
            <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/45 px-4 py-3 text-right sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-black text-slate-950">فید گفت‌وگوها</p>
                <p className="mt-1 text-xs text-slate-500">ترکیب پیش‌نمایش، محو شدن انتهای لیست و اسکرول بعد از مشاهده کامل.</p>
              </div>
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-violet-700">
                <MessageCircle className="h-3.5 w-3.5" />
                {toPersianDigits(filteredDiscussions.length)} پیام
              </span>
            </div>

            <div className="relative">
              <div className={cn("discussion-feed divide-y divide-violet-50 transition-[max-height] duration-500", showAllDiscussions ? "max-h-[520px] overflow-y-auto overscroll-contain sm:max-h-[640px]" : "max-h-[480px] overflow-hidden sm:max-h-[560px]")}>
                {visibleDiscussions.map((comment) => (
                  <div key={comment.id} className="px-4 py-3">
                    <DiscussionCard
                      comment={comment}
                      repliesOpen={openReplyIds.includes(comment.id)}
                      replyOpen={replyingToId === comment.id}
                      replyText={replyingToId === comment.id ? replyText : ""}
                      onReplyTextChange={setReplyText}
                      onSubmitReply={handleSubmitReply}
                      onCancelReply={() => {
                        setReplyingToId(null);
                        setReplyText("");
                      }}
                      onToggleLike={handleToggleLike}
                      onToggleReplying={(commentId) => {
                        setReplyingToId((current) => (current === commentId ? null : commentId));
                        setReplyText("");
                      }}
                      onToggleReplies={(commentId) =>
                        setOpenReplyIds((current) => (current.includes(commentId) ? current.filter((id) => id !== commentId) : [...current, commentId]))
                      }
                    />
                  </div>
                ))}
              </div>

              {!showAllDiscussions && remainingCount > 0 ? <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-white via-white/90 to-transparent" /> : null}
            </div>

            <div className="border-t border-violet-100 bg-white px-4 py-3 text-center">
              <button
                type="button"
                onClick={() => setShowAllDiscussions((value) => !value)}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100"
              >
                {showAllDiscussions ? "بستن لیست گفت‌وگوها" : remainingCount > 0 ? `مشاهده ${toPersianDigits(remainingCount)} گفت‌وگوی دیگر` : "همه گفت‌وگوها نمایش داده شده"}
                <ChevronDown className={cn("h-4 w-4 transition", showAllDiscussions && "rotate-180")} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}

function QuestionsSection() {
  const [openQuestionId, setOpenQuestionId] = useState<string>(questions[0]?.id ?? "");

  return (
    <SectionCard id="faq" className="scroll-mt-24 p-4 sm:p-5 md:scroll-mt-28 md:p-8" dir="rtl">
      <div className="mb-6 text-right">
        <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
          <Info className="h-4 w-4" />
          پرسش‌های مهم
        </span>
        <h2 className="text-2xl font-black text-slate-950 md:text-3xl">قبل از همراهی بدان</h2>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-500">
          فقط سؤال‌های ضروری را نگه داشتیم؛ کوتاه، قابل اسکن و نزدیک تصمیم نهایی.
        </p>
      </div>

      <div className="mb-4 rounded-3xl border border-emerald-100 bg-emerald-50/60 p-4 text-right">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black text-slate-950">مهم‌ترین نکته</p>
            <p className="mt-1 text-sm leading-7 text-slate-600">
              اگر پروژه به حداقل هدف نرسد، مبلغ همراهی طبق قوانین رواج بازگردانده می‌شود.
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-violet-100 bg-white">
        <div className="divide-y divide-violet-50">
          {questions.map((item, index) => {
            const open = item.id === openQuestionId;
            const Icon = item.icon;
            const t = toneClasses[item.tone];

            return (
              <article
                key={item.id}
                className="faq-card bg-white text-right transition duration-300 hover:bg-violet-50/25"
                style={{ animationDelay: `${index * 45}ms` }}
              >
                <button
                  type="button"
                  onClick={() => setOpenQuestionId(open ? "" : item.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-4 px-4 py-4 text-right"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl border", t.soft, t.text, t.border)}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", t.soft, t.text)}>{item.category}</span>
                        {item.important ? (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-black text-emerald-700">مهم</span>
                        ) : null}
                      </div>
                      <h3 className="text-sm font-black leading-7 text-slate-950">{item.question}</h3>
                      {!open ? <p className="mt-1 text-xs leading-6 text-slate-500">{item.summary}</p> : null}
                    </div>
                  </div>

                  <ChevronDown className={cn("mt-3 h-5 w-5 shrink-0 text-slate-400 transition duration-300", open && "rotate-180 text-violet-700")} />
                </button>

                {open ? (
                  <div className="faq-answer mx-3 mb-3 rounded-2xl bg-violet-50/60 p-3 sm:mx-4 sm:mb-4 sm:p-4">
                    <p className="text-sm leading-8 text-slate-600">{item.answer}</p>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </div>
    </SectionCard>
  );
}

function FinalCta() {
  return (
    <section className="overflow-hidden rounded-[1.5rem] border border-violet-100 bg-violet-50/55 p-4 sm:p-6 md:rounded-[2rem] md:p-8" dir="rtl">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl text-center md:text-right">
          <h2 className="text-2xl font-black text-slate-950 md:text-3xl">اگر این ابزار برایت مفید است، همراهش شو</h2>
          <p className="mt-3 text-sm leading-7 text-slate-500">با همراهی تو، ساخت محصول سریع‌تر جلو می‌رود و نسخه بهتر زودتر به دست فروشگاه‌های اینستاگرامی می‌رسد.</p>
        </div>
        <div className="mx-auto flex w-full flex-col gap-3 md:mx-0 md:w-[300px] lg:w-[330px]">
          <AnimatedButton icon={Heart} className="w-full">همراهی با این ایده</AnimatedButton>
          <AnimatedButton icon={Gift} variant="ghost" className="w-full">مشاهده هدیه‌ها</AnimatedButton>
        </div>
      </div>
    </section>
  );
}

function RavajInteractionStyles() {
  return (
    <style jsx global>{`
      @keyframes cardFadeIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes buttonGlow {
        0%, 100% { box-shadow: 0 16px 34px rgba(109, 40, 217, 0.20); }
        50% { box-shadow: 0 22px 48px rgba(109, 40, 217, 0.30); }
      }

      @keyframes ravajHeartBeat {
        0%, 100% { transform: scale(1); }
        18% { transform: scale(1.2); }
        34% { transform: scale(0.96); }
        52% { transform: scale(1.12); }
        70% { transform: scale(1); }
      }

      button,
      [role="button"] {
        cursor: pointer;
      }

      @keyframes tabPanelEnter {
        from { opacity: 0; transform: translateY(8px) scale(0.995); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes tabSoftIn {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes activeTabMicroPulse {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-1px); }
      }

      @keyframes activeIconNudge {
        0%, 100% { transform: rotate(0deg) scale(1); }
        35% { transform: rotate(-7deg) scale(1.08); }
        70% { transform: rotate(4deg) scale(1.03); }
      }

      @keyframes supporterRowIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes updateRowIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes updateFeatureGlow {
        0%, 100% { box-shadow: 0 18px 42px rgba(109,40,217,0.16); }
        50% { box-shadow: 0 22px 58px rgba(109,40,217,0.22); }
      }

      @keyframes updateDetailIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes discussionCardIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes faqCardIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
      }

      @keyframes faqAnswerIn {
        from { opacity: 0; transform: translateY(6px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .section-card {
        animation: cardFadeIn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .tab-button {
        animation: tabSoftIn 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .active-tab-item {
        animation: activeTabMicroPulse 2.4s ease-in-out infinite;
      }

      .tab-active-icon {
        animation: activeIconNudge 2.6s ease-in-out infinite;
      }

      .supporter-row {
        animation: supporterRowIn 0.36s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      @keyframes roadmapCardIn {
        from { opacity: 0; transform: translateY(14px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes roadmapActivePulse {
        0%, 100% { box-shadow: 0 14px 26px rgba(109,40,217,0.22); }
        50% { box-shadow: 0 18px 34px rgba(109,40,217,0.32); }
      }

      @keyframes roadmapProgressShine {
        0% { background-position: 0% 50%; }
        100% { background-position: 120% 50%; }
      }

      .roadmap-track {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.30) transparent;
      }

      .roadmap-track::-webkit-scrollbar {
        height: 8px;
      }

      .roadmap-track::-webkit-scrollbar-track {
        background: transparent;
      }

      .roadmap-track::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
      }

      .roadmap-stage-card {
        animation: roadmapCardIn 0.42s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .roadmap-progress,
      .roadmap-flow-line {
        background-image: linear-gradient(90deg, #6d28d9, #8b5cf6, #c084fc, #6d28d9);
        background-size: 220% 100%;
        animation: roadmapProgressShine 4s linear infinite;
      }

      @keyframes giftCardIn {
        from { opacity: 0; transform: translateY(12px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes giftPanelIn {
        from { opacity: 0; transform: translateY(10px); }
        to { opacity: 1; transform: translateY(0); }
      }

      .gift-preview-card,
      .gift-list-card {
        animation: giftCardIn 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .gift-all-panel {
        animation: giftPanelIn 0.34s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .gift-view-all-btn {
        box-shadow: 0 10px 24px rgba(109,40,217,0.06);
      }

      .gift-tabs {
        scrollbar-width: none;
      }

      .gift-tabs::-webkit-scrollbar {
        display: none;
      }

      .update-feature-card {
        animation: updateFeatureGlow 3.2s ease-in-out infinite;
      }

      .update-feed-row {
        animation: updateRowIn 0.34s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .update-detail {
        animation: updateDetailIn 0.24s ease both;
      }

      .updates-feed {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .updates-feed::-webkit-scrollbar {
        width: 8px;
      }

      .updates-feed::-webkit-scrollbar-track {
        background: transparent;
      }

      .updates-feed::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .updates-feed::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .discussion-card {
        animation: discussionCardIn 0.34s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .discussion-detail {
        animation: updateDetailIn 0.24s ease both;
      }

      .discussion-feed {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .discussion-feed::-webkit-scrollbar {
        width: 8px;
      }

      .discussion-feed::-webkit-scrollbar-track {
        background: transparent;
      }

      .discussion-feed::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .discussion-feed::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .faq-card {
        animation: faqCardIn 0.32s cubic-bezier(0.2,0.8,0.2,1) both;
      }

      .faq-answer {
        animation: faqAnswerIn 0.24s ease both;
      }

      .faq-trust-card {
        transition: border-color 260ms ease, box-shadow 260ms ease, transform 260ms ease;
      }

      .faq-trust-card:hover {
        transform: translateY(-2px);
        border-color: rgba(16,185,129,0.28);
        box-shadow: 0 18px 38px rgba(16,185,129,0.08);
      }

      .supporter-stat-card {
        isolation: isolate;
      }

      .supporters-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(124,58,237,0.28) transparent;
      }

      .supporters-scroll::-webkit-scrollbar {
        width: 8px;
      }

      .supporters-scroll::-webkit-scrollbar-track {
        background: transparent;
      }

      .supporters-scroll::-webkit-scrollbar-thumb {
        background: rgba(124,58,237,0.24);
        border-radius: 999px;
        border: 2px solid white;
      }

      .supporters-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(124,58,237,0.38);
      }

      .tabs-shell {
        overflow-x: auto;
        overflow-y: visible;
        scrollbar-width: none;
      }

      .tabs-shell::-webkit-scrollbar {
        display: none;
      }

      .full-width-soft-tabs {
        transition: box-shadow 0.28s ease, border-color 0.28s ease;
      }

      .full-width-soft-tabs {
        overflow-x: auto;
        overflow-y: visible;
        scrollbar-width: none;
        -webkit-overflow-scrolling: touch;
      }

      .full-width-soft-tabs::-webkit-scrollbar {
        display: none;
      }

      .full-width-soft-tabs:hover {
        border-color: rgba(221,214,254,0.95);
        box-shadow:
          inset 4px 4px 11px rgba(76,29,149,0.05),
          inset -4px -4px 11px rgba(255,255,255,0.96),
          0 12px 30px rgba(76,29,149,0.04);
      }

      @media (max-width: 640px) {
        .full-width-soft-tabs [role="tablist"] {
          min-width: 680px;
        }

        .full-width-soft-tabs {
          overflow-x: auto;
          scrollbar-width: none;
        }

        .full-width-soft-tabs::-webkit-scrollbar {
          display: none;
        }
      }

      .tab-panel {
        scroll-margin-top: 112px;
        animation: tabPanelEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
      }

      .stat-card {
        position: relative;
        isolation: isolate;
        overflow: hidden;
        transition: border-color 260ms ease, box-shadow 260ms ease, background-color 260ms ease, transform 260ms ease;
      }

      .stat-card::before,
      .stat-card::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .stat-card::before {
        inset: 0;
        z-index: 0;
        opacity: 0;
        background: linear-gradient(135deg, rgba(var(--stat-rgb), 0.09), rgba(255, 255, 255, 0.9) 48%, rgba(var(--stat-rgb), 0.045));
        transition: opacity 260ms ease;
      }

      .stat-card::after {
        inset-inline: 18px;
        top: 0;
        height: 2px;
        z-index: 0;
        border-radius: 999px;
        opacity: 0;
        transform: scaleX(0.42);
        background: linear-gradient(90deg, transparent, rgba(var(--stat-rgb), 0.78), transparent);
        transition: opacity 260ms ease, transform 260ms ease;
      }

      .stat-card:hover {
        border-color: rgba(var(--stat-rgb), 0.28);
        background-color: rgba(255, 255, 255, 0.98);
        box-shadow: 0 18px 44px rgba(var(--stat-rgb), 0.12);
      }

      .stat-card:hover::before,
      .stat-card:hover::after { opacity: 1; }
      .stat-card:hover::after { transform: scaleX(1); }
      .stat-card:hover .stat-icon { transform: scale(1.055); box-shadow: 0 12px 26px rgba(var(--stat-rgb), 0.13); }
      .stat-card:hover .stat-value { color: rgb(var(--stat-rgb)); }

      .stat-card-violet { --stat-rgb: 109, 40, 217; }

      .ravaj-btn {
        isolation: isolate;
        will-change: transform, box-shadow, border-color, background-color, color;
      }

      .ravaj-btn::before,
      .ravaj-btn::after {
        content: "";
        position: absolute;
        pointer-events: none;
      }

      .ravaj-btn-icon {
        will-change: transform, background-color, color;
      }

      .ravaj-btn-solid {
        border-color: rgba(109, 40, 217, 0.78);
        color: #ffffff;
        background: #6d28d9;
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.16), 0 14px 30px rgba(109,40,217,0.20);
      }

      .ravaj-btn-solid::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: #5b21b6;
        transform: scaleX(0);
        transform-origin: right;
        transition: transform 360ms cubic-bezier(0.2, 0.85, 0.25, 1);
      }

      .ravaj-btn-solid::after {
        inset: -2px;
        z-index: -2;
        border-radius: inherit;
        background: rgba(109,40,217,0.32);
        opacity: 0;
        filter: blur(14px);
        transition: opacity 280ms ease;
      }

      .ravaj-btn-solid:hover {
        transform: translateY(-2px);
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.18), 0 22px 56px rgba(109,40,217,0.24);
      }

      .ravaj-btn-solid:hover::before { transform: scaleX(1); }
      .ravaj-btn-solid:hover::after { opacity: 1; }
      .ravaj-btn-solid .ravaj-btn-icon { background: rgba(255,255,255,0.16); color: #ffffff; }
      .ravaj-btn-solid:hover .ravaj-btn-icon { transform: translateX(-3px) rotate(-5deg) scale(1.06); background: rgba(255,255,255,0.22); }
      .ravaj-btn-solid:hover svg { animation: ravajHeartBeat 0.92s ease-in-out infinite; }

      .ravaj-btn-ghost,
      .ravaj-btn-soft {
        border-color: rgba(226, 232, 240, 0.96);
        color: #334155;
        background: rgba(255,255,255,0.94);
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
      }

      .ravaj-btn-soft {
        border-color: #ddd6fe;
        color: #6d28d9;
        background: #f5f3ff;
      }

      .ravaj-btn-ghost::before,
      .ravaj-btn-soft::before {
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background: rgba(109, 40, 217, 0.08);
        opacity: 0;
        transition: opacity 240ms ease;
      }

      .ravaj-btn-ghost:hover,
      .ravaj-btn-soft:hover {
        color: #6d28d9;
        border-color: #d7c7ff;
        background: #ffffff;
        box-shadow: 0 20px 48px rgba(76, 29, 149, 0.14);
        transform: translateY(-1px);
      }

      .ravaj-btn-ghost:hover::before,
      .ravaj-btn-soft:hover::before { opacity: 1; }
      .ravaj-btn-ghost .ravaj-btn-icon,
      .ravaj-btn-soft .ravaj-btn-icon { color: currentColor; background: #f4f1fb; }
      .ravaj-btn-ghost:hover .ravaj-btn-icon,
      .ravaj-btn-soft:hover .ravaj-btn-icon { transform: translateX(-2px) rotate(-4deg) scale(1.05); background: #efe7ff; }

      .ravaj-btn-orange {
        border-color: #fed7aa;
        color: #ea580c;
        background: rgba(255,255,255,0.94);
        box-shadow: 0 12px 26px rgba(249,115,22,0.08);
      }

      .ravaj-btn-orange:hover {
        border-color: #fb923c;
        color: #c2410c;
        box-shadow: 0 24px 62px rgba(249,115,22,0.18);
        transform: translateY(-2px);
      }

      .ravaj-btn-orange .ravaj-btn-icon { color: currentColor; background: #fff3e3; }
      .ravaj-btn-orange:hover .ravaj-btn-icon { transform: rotate(5deg) scale(1.06); background: #ffedd5; }
      .ravaj-btn.is-active { animation: buttonGlow 2.4s ease-in-out infinite; }
      .ravaj-btn:active { transform: translateY(0) scale(0.988); }


      @keyframes ravajMediaInNext {
        from { opacity: 0; transform: translateX(-18px) scale(1.015); filter: blur(4px); }
        to { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
      }

      @keyframes ravajMediaInPrev {
        from { opacity: 0; transform: translateX(18px) scale(1.015); filter: blur(4px); }
        to { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
      }

      .ravaj-media-frame {
        animation-duration: 420ms;
        animation-timing-function: cubic-bezier(0.2, 0.85, 0.25, 1);
        animation-fill-mode: both;
        will-change: opacity, transform, filter;
      }

      .ravaj-media-frame.from-next { animation-name: ravajMediaInNext; }
      .ravaj-media-frame.from-prev { animation-name: ravajMediaInPrev; }

      .ravaj-media-switch:hover {
        transform: translateY(-1px);
      }

      .ravaj-media-scroll {
        scrollbar-width: thin;
        scrollbar-color: rgba(109, 40, 217, 0.42) rgba(237, 233, 254, 0.72);
        scroll-padding-inline: 0.25rem;
      }

      .ravaj-media-scroll::-webkit-scrollbar {
        height: 9px;
      }

      .ravaj-media-scroll::-webkit-scrollbar-track {
        border-radius: 999px;
        background: rgba(237, 233, 254, 0.72);
      }

      .ravaj-media-scroll::-webkit-scrollbar-thumb {
        border-radius: 999px;
        border: 2px solid rgba(237, 233, 254, 0.72);
        background: rgba(109, 40, 217, 0.45);
      }

      .ravaj-media-scroll::-webkit-scrollbar-thumb:hover {
        background: rgba(109, 40, 217, 0.68);
      }

      .ravaj-media-thumb::after {
        content: "";
        position: absolute;
        inset-inline: 16px;
        bottom: 0;
        height: 2px;
        border-radius: 999px;
        background: linear-gradient(90deg, transparent, rgba(109,40,217,0.86), transparent);
        opacity: 0;
        transform: scaleX(0.35);
        transition: opacity 260ms ease, transform 260ms ease;
      }

      .ravaj-media-thumb:hover::after,
      .ravaj-media-thumb:focus-visible::after {
        opacity: 1;
        transform: scaleX(1);
      }


      @media (max-width: 640px) {
        .section-card {
          border-radius: 1.25rem;
          box-shadow: 0 12px 34px rgba(76,29,149,0.05);
        }

        .ravaj-btn {
          min-height: 44px;
          border-radius: 1rem;
          padding: 0.65rem 0.8rem;
          font-size: 0.78rem;
        }

        .ravaj-btn-icon {
          width: 1.75rem;
          height: 1.75rem;
        }

        .tab-panel {
          scroll-margin-top: 84px;
        }

        .roadmap-track,
        .ravaj-media-scroll,
        .gift-tabs {
          -webkit-overflow-scrolling: touch;
        }

        .roadmap-stage-card {
          width: 220px;
        }

        .gift-preview-card {
          min-height: auto;
        }

        .update-feature-card {
          animation: none;
        }

        .faq-card button {
          align-items: flex-start;
        }

        .discussion-card,
        .supporter-row,
        .update-feed-row {
          animation-duration: 0.26s;
        }
      }

      @media (min-width: 641px) and (max-width: 1023px) {
        .roadmap-stage-card {
          width: 236px;
        }
      }

      @media (min-width: 1280px) {
        .section-card {
          scroll-margin-top: 112px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .section-card,
        .ravaj-btn,
        .ravaj-btn::before,
        .ravaj-btn::after,
        .ravaj-btn-icon,
        .stat-card,
        .stat-card::before,
        .stat-card::after,
        .stat-icon {
          animation: none !important;
          transition: none !important;
        }
      }
    `}</style>
  );
}

export function ActiveTabPanel({ activeTab }: { activeTab: string }) {
  return (
    <div id="tab-panel" className="tab-panel" dir="rtl">
      {activeTab === "intro" ? <ProductIntro /> : null}
      {activeTab === "supporters" ? <SupportersSection /> : null}
      {activeTab === "roadmap" ? <RoadmapSection /> : null}
      {activeTab === "updates" ? <UpdatesSection /> : null}
      {activeTab === "discussions" ? <DiscussionsSection /> : null}
    </div>
  );
}

function PersistentDecisionSections({
  selectedPackage,
  onSelectPackage,
}: {
  selectedPackage: string;
  onSelectPackage: (id: string) => void;
}) {
  return (
    <div className="space-y-6" dir="rtl">
      <SupportPackages selectedPackage={selectedPackage} onSelect={onSelectPackage} />
    </div>
  );
}

function HamrahiDetailFunctionalPageContent({ mediaItems = defaultHamrahiMediaItems }: { mediaItems?: HamrahiMediaItem[] }) {
  const params = useParams<{ slug: string }>();
  const item = getHamrahiBySlug(params?.slug);
  const [activeTab, setActiveTab] = useState<string>("intro");
  const [selectedPackage, setSelectedPackage] = useState("silver");

  if (!item) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-4 pt-28 text-slate-900 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
        <div className="mx-auto max-w-2xl rounded-[2rem] border border-violet-100 bg-white p-6 text-right shadow-[0_20px_70px_rgba(76,29,149,0.075)]">
          <span className="inline-flex rounded-full bg-slate-100 px-4 py-2 text-xs font-black text-slate-500">دعوت پیدا نشد</span>
          <h1 className="mt-4 text-2xl font-black text-slate-950">این دعوت به همراهی در رواج وجود ندارد</h1>
          <p className="mt-3 text-sm font-bold leading-8 text-slate-500">ممکن است لینک تغییر کرده باشد یا این دعوت هنوز منتشر نشده باشد.</p>
          <a href="/hamrahi" className="mt-5 inline-flex rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white">بازگشت به همراهی‌ها</a>
        </div>
      </main>
    );
  }

  const handleTabClick = (id: string) => {
    setActiveTab(id);
    window.requestAnimationFrame(() => {
      document.getElementById("tab-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleShare = async () => {
    const shareData = {
      title: item.title,
      text: `جزئیات همراهی با ${item.title} در رواج`,
      url: typeof window !== "undefined" ? window.location.href : "",
    };

    const nav = typeof window !== "undefined" ? window.navigator : undefined;
    if (!nav) return;

    if (typeof nav.share === "function") {
      await nav.share(shareData).catch(() => undefined);
      return;
    }

    if (nav.clipboard && shareData.url) {
      await nav.clipboard.writeText(shareData.url).catch(() => undefined);
    }
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#fbf9ff] px-3 pb-8 pt-[72px] text-slate-900 sm:px-4 md:px-6 md:pt-[88px] lg:px-8 xl:px-10 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]"
    >
      <RavajInteractionStyles />
      <div className="mx-auto w-full max-w-[1600px] space-y-4 sm:space-y-5 lg:space-y-6">
        {/* Hero intentionally has no outer white card so the banner blends with the page background. */}
        <section className="relative overflow-visible" dir="rtl">
          <div className="grid gap-4 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)] xl:grid-cols-[minmax(360px,470px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(390px,490px)_minmax(0,1fr)]">
            <HeroSummary onShare={handleShare} />
            <MediaGallery items={mediaItems} />
          </div>
        </section>

        <ProgressStrip />
        <Tabs activeTab={activeTab} onTabClick={handleTabClick} />
        <ActiveTabPanel activeTab={activeTab} />
        <PersistentDecisionSections selectedPackage={selectedPackage} onSelectPackage={setSelectedPackage} />
        <QuestionsSection />
        <FinalCta />
      </div>
    </main>
  );
}

/**
 * نمونه اتصال ۴ عکس و ۱ ویدیو واقعی:
 *
 * <HamrahiDetailFunctionalPageContent
 *   mediaItems={[
 *     {
 *       id: "demo-video",
 *       type: "video",
 *       src: "/images/hamrahi/order/demo.mp4",
 *       poster: "/images/hamrahi/order/image-1.png",
 *       title: "دموی محصول",
 *       alt: "دموی محصول",
 *       duration: "۱:۲۵",
 *     },
 *     { id: "image-1", type: "image", src: "/images/hamrahi/order/image-1.png", title: "نمای داشبورد", alt: "نمای داشبورد" },
 *     { id: "image-2", type: "image", src: "/images/hamrahi/order/image-2.png", title: "مدیریت سفارش‌ها", alt: "مدیریت سفارش‌ها" },
 *     { id: "image-3", type: "image", src: "/images/hamrahi/order/image-3.png", title: "گزارش فروش", alt: "گزارش فروش" },
 *     { id: "image-4", type: "image", src: "/images/hamrahi/order/image-4.png", title: "نمای موبایل", alt: "نمای موبایل" },
 *   ]}
 * />
 */
export default function HamrahiDetailGiftsTablet2x2Page() {
  return <HamrahiDetailFunctionalPageContent />;
}
