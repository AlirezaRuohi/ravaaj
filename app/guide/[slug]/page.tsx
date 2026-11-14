import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BarChart3, BookOpen, Check, CheckCircle2, ClipboardCheck, Eye, Gift, ImageIcon, Lightbulb, MessageCircle, Plus, Rocket, ShieldCheck, ShoppingBag, Star, UserPlus, UsersRound, WalletCards } from "lucide-react";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { getPublicSiteUrl } from "@/lib/site-url";

type VisualType =
  | "form"
  | "gallery"
  | "pricing"
  | "review"
  | "analytics"
  | "profile"
  | "idea"
  | "campaign"
  | "messages"
  | "payment";

type StepItem = {
  title: string;
  description: string;
  visual: VisualType;
};

type ChecklistItem = {
  title: string;
  icon: LucideIcon;
  tone: "green" | "violet" | "amber";
};

type GuideData = {
  slug: string;
  eyebrow: string;
  titlePrefix: string;
  titleHighlight: string;
  titleSuffix: string;
  description: string;
  audience: string;
  heroImage: string;
  heroAlt: string;
  primaryCta: {
    label: string;
    href: string;
  };
  secondaryCta: {
    label: string;
    href: string;
  };
  badges: Array<{
    label: string;
    icon: LucideIcon;
  }>;
  checklist: ChecklistItem[];
  note: {
    title: string;
    text: string;
  };
  steps: StepItem[];
  seo: {
    title: string;
    description: string;
    keywords: string[];
    canonical: string;
    ogImage: string;
  };
};

const SITE_URL = getPublicSiteUrl();
const heroImage = "/images/guide/details/training-hero.webp";

const commonBadges = [
  { label: "آسان و مرحله‌ای", icon: CheckCircle2 },
  { label: "همراه با تصویر", icon: ImageIcon },
  { label: "مناسب سازنده‌ها", icon: UsersRound },
];

const guides: Record<string, GuideData> = {
  products: {
    slug: "products",
    eyebrow: "آموزش سازنده‌ها",
    titlePrefix: "آموزش ثبت",
    titleHighlight: "محصول",
    titleSuffix: "در رواج",
    description:
      "یاد بگیر چطور محصولت را قدم‌به‌قدم ثبت کنی، منتشر کنی و بازخورد بگیری.",
    audience: "مناسب سازنده‌ها",
    heroImage,
    heroAlt: "تصویرسازی کتاب آموزشی رواج برای آموزش ثبت محصول",
    primaryCta: { label: "شروع ثبت محصول", href: "/me?view=product-submit" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: commonBadges,
    checklist: [
      { title: "اسکرین‌شات واضح", icon: ImageIcon, tone: "green" },
      { title: "توضیح کوتاه و دقیق", icon: ClipboardCheck, tone: "violet" },
      { title: "روش دسترسی مشخص", icon: ShoppingBag, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "محصول‌های دیجیتالی که اسکرین‌شات واقعی، توضیح روشن و روش دسترسی یا خرید مشخص دارند، به کاربران کمک می‌کنند پیش از استفاده تصمیم آگاهانه‌تری بگیرند.",
    },
    steps: [
      {
        title: "اطلاعات پایه را وارد کن",
        description:
          "نام محصول، دسته‌بندی، توضیح کوتاه و وضعیت محصول را مشخص کن.",
        visual: "form",
      },
      {
        title: "عکس‌های محصول را اضافه کن",
        description:
          "چند اسکرین‌شات واقعی و باکیفیت از محیط محصول بارگذاری کن تا کاربران با امکانات آن آشنا شوند.",
        visual: "gallery",
      },
      {
        title: "قیمت و روش ارتباط را ثبت کن",
        description:
          "در صورت نیاز قیمت یا بازه قیمت را مشخص کن و روش دسترسی به محصول و راه ارتباطی مناسب را وارد کن.",
        visual: "pricing",
      },
      {
        title: "محصول را برای بررسی بفرست",
        description:
          "بعد از تکمیل اطلاعات، محصولت را ارسال کن تا تیم رواج آن را بررسی و منتشر کند.",
        visual: "review",
      },
      {
        title: "بعد از انتشار، بازخوردها را دنبال کن",
        description:
          "بازدیدها، ذخیره‌ها، واکنش‌ها و درخواست‌های کاربران را از داشبورد ببین.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش ثبت محصول در رواج",
      description:
        "آموزش ثبت محصول دیجیتال در رواج؛ از اطلاعات پایه و اسکرین‌شات محصول تا روش دسترسی، ارسال برای بررسی و پیگیری بازخوردها.",
      keywords: [
        "آموزش ثبت محصول",
        "ثبت محصول در رواج",
        "ثبت محصول",
        "راهنمای سازنده‌ها",
        "داشبورد رواج",
      ],
      canonical: "/guide/products",
      ogImage: "/images/guide/details/og-products.jpg",
    },
  },

  signup: {
    slug: "signup",
    eyebrow: "آموزش شروع",
    titlePrefix: "آموزش",
    titleHighlight: "ثبت‌نام",
    titleSuffix: "در رواج",
    description:
      "قدم‌به‌قدم یاد بگیر چطور حساب بسازی، اطلاعاتت را تکمیل کنی و آماده استفاده از رواج شوی.",
    audience: "مناسب کاربران جدید",
    heroImage,
    heroAlt: "تصویرسازی کتاب آموزشی رواج برای ثبت‌نام",
    primaryCta: { label: "شروع ثبت‌نام", href: "/auth" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "سریع و ساده", icon: CheckCircle2 },
      { label: "امن", icon: ShieldCheck },
      { label: "مناسب شروع", icon: UserPlus },
    ],
    checklist: [
      { title: "شماره یا ایمیل معتبر", icon: UserPlus, tone: "green" },
      { title: "رمز امن", icon: ShieldCheck, tone: "violet" },
      { title: "تکمیل پروفایل", icon: ClipboardCheck, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "اطلاعات واقعی و قابل تایید، بازیابی حساب و دریافت اعلان‌های مهم را برای شما ساده‌تر می‌کند.",
    },
    steps: [
      {
        title: "صفحه ثبت‌نام را باز کن",
        description: "روی ورود یا ثبت‌نام بزن و مسیر ساخت حساب را انتخاب کن.",
        visual: "profile",
      },
      {
        title: "اطلاعات اولیه را وارد کن",
        description: "نام، شماره یا ایمیل و اطلاعات لازم را کامل و دقیق وارد کن.",
        visual: "form",
      },
      {
        title: "کد تایید را ثبت کن",
        description: "کد ارسال‌شده را وارد کن تا راه ارتباطی شما تایید شود.",
        visual: "review",
      },
      {
        title: "پروفایل را تکمیل کن",
        description: "تصویر، نام نمایشی و اطلاعات ضروری را کامل کن.",
        visual: "profile",
      },
      {
        title: "استفاده از رواج را شروع کن",
        description: "حالا می‌توانی محصول‌ها را ببینی، دنبال کنی یا فعالیت سازنده را شروع کنی.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش ثبت‌نام در رواج",
      description:
        "راهنمای ثبت‌نام در رواج؛ ساخت حساب، تایید اطلاعات، تکمیل پروفایل و شروع استفاده از امکانات رواج.",
      keywords: ["ثبت‌نام رواج", "ساخت حساب رواج", "ورود به رواج", "آموزش رواج"],
      canonical: "/guide/signup",
      ogImage: "/images/guide/details/og-signup.jpg",
    },
  },

  ideas: {
    slug: "ideas",
    eyebrow: "آموزش ثبت نیاز",
    titlePrefix: "آموزش ثبت",
    titleHighlight: "نیاز",
    titleSuffix: "در رواج",
    description:
      "نیازت را شفاف ثبت کن تا کاربران درباره آن نظر بدهند و سازنده‌ها آن را بررسی کنند.",
    audience: "مناسب کاربران",
    heroImage,
    heroAlt: "تصویرسازی کتاب آموزشی رواج برای ثبت نیاز",
    primaryCta: { label: "ثبت نیاز جدید", href: "/needs/submit" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "مرحله‌ای", icon: CheckCircle2 },
      { label: "مناسب نیازها", icon: Lightbulb },
      { label: "بازخورد محور", icon: MessageCircle },
    ],
    checklist: [
      { title: "عنوان روشن", icon: Lightbulb, tone: "green" },
      { title: "مسئله مشخص", icon: ClipboardCheck, tone: "violet" },
      { title: "مخاطب هدف", icon: UsersRound, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "نیازهایی که مسئله، موقعیت و مخاطب درگیر را واضح توضیح می‌دهند، بازخورد دقیق‌تری می‌گیرند.",
    },
    steps: [
      {
        title: "عنوان نیاز را بنویس",
        description: "یک عنوان کوتاه، ساده و قابل فهم برای نیاز انتخاب کن.",
        visual: "idea",
      },
      {
        title: "مسئله را توضیح بده",
        description: "بگو این نیاز در چه موقعیتی رخ می‌دهد و چرا مهم است.",
        visual: "form",
      },
      {
        title: "راه‌حل را معرفی کن",
        description: "شرح بده چه نتیجه یا راه‌حلی برای این نیاز انتظار داری.",
        visual: "gallery",
      },
      {
        title: "برای بازخورد ارسال کن",
        description: "نیاز را منتشر کن تا کاربران نظر بدهند و آن را دنبال کنند.",
        visual: "review",
      },
      {
        title: "نیاز را تکمیل کن",
        description: "بازخوردها را بررسی کن و توضیحات نیاز را دقیق‌تر کن.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش ثبت نیاز در رواج",
      description:
        "راهنمای ثبت نیاز در رواج؛ از نوشتن عنوان و توضیح مسئله تا انتشار، دریافت بازخورد و تکمیل نیاز.",
      keywords: ["ثبت نیاز", "آموزش ثبت نیاز", "نیاز در رواج", "راهنمای ثبت نیاز"],
      canonical: "/guide/needs",
      ogImage: "/images/guide/details/og-ideas.jpg",
    },
  },

  campaigns: {
    slug: "campaigns",
    eyebrow: "آموزش همراهی",
    titlePrefix: "آموزش ثبت",
    titleHighlight: "همراهی",
    titleSuffix: "در رواج",
    description:
      "یاد بگیر چطور برای محصول خود همراهی بسازی و کاربران را همراه کنی.",
    audience: "مناسب سازنده‌ها",
    heroImage,
    heroAlt: "تصویرسازی کتاب آموزشی رواج برای ساخت همراهی",
    primaryCta: { label: "شروع ساخت همراهی", href: "/me?view=hamrahi-submit" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "مرحله‌ای", icon: CheckCircle2 },
      { label: "مناسب سازنده‌ها", icon: UsersRound },
      { label: "هدفمند", icon: Rocket },
    ],
    checklist: [
      { title: "هدف همراهی", icon: Rocket, tone: "green" },
      { title: "هدیه یا مزیت", icon: Gift, tone: "violet" },
      { title: "زمان‌بندی مشخص", icon: ClipboardCheck, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "همراهی‌هایی که هدف روشن، مزیت جذاب و توضیح قابل اعتماد دارند، همراهان بیشتری جذب می‌کنند.",
    },
    steps: [
      {
        title: "هدف همراهی را مشخص کن",
        description: "بگو همراهی برای معرفی، اعتبارسنجی یا فروش محصول ساخته می‌شود.",
        visual: "campaign",
      },
      {
        title: "محصول را انتخاب کن",
        description: "همراهی را به محصول مرتبط وصل کن.",
        visual: "gallery",
      },
      {
        title: "هدیه و شرایط را تعریف کن",
        description: "مزیت همراهی، زمان‌بندی و شرایط را شفاف بنویس.",
        visual: "payment",
      },
      {
        title: "همراهی را برای بررسی بفرست",
        description: "اطلاعات را نهایی کن و برای بررسی تیم رواج ارسال کن.",
        visual: "review",
      },
      {
        title: "نتیجه همراهی را دنبال کن",
        description: "آمار همراهی، بازدید و عملکرد همراهی را بررسی کن.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش ثبت همراهی در رواج",
      description:
        "راهنمای ساخت همراهی در رواج؛ تعیین هدف، انتخاب محصول، تعریف هدیه، ارسال برای بررسی و پیگیری عملکرد همراهی.",
      keywords: ["ثبت همراهی", "ساخت همراهی در رواج", "همراهی محصول", "آموزش همراهی"],
      canonical: "/guide/hamrahi",
      ogImage: "/images/guide/details/og-campaigns.jpg",
    },
  },

  "campaign-management": {
    slug: "campaign-management",
    eyebrow: "آموزش مدیریت",
    titlePrefix: "آموزش",
    titleHighlight: "مدیریت همراهی",
    titleSuffix: "در رواج",
    description:
      "همراهی‌های فعال را مدیریت کن، عملکردشان را بررسی کن و تصمیم‌های بهتری بگیر.",
    audience: "مناسب سازنده‌ها",
    heroImage,
    heroAlt: "تصویرسازی آموزشی رواج برای مدیریت همراهی",
    primaryCta: { label: "رفتن به همراهی‌ها", href: "/me?view=campaigns" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "داشبوردی", icon: BarChart3 },
      { label: "قابل پیگیری", icon: Eye },
      { label: "کاربردی", icon: Lightbulb },
    ],
    checklist: [
      { title: "بررسی آمار", icon: BarChart3, tone: "green" },
      { title: "پاسخ به همراهان", icon: MessageCircle, tone: "violet" },
      { title: "بهبود توضیحات", icon: ClipboardCheck, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "بررسی منظم عملکرد همراهی باعث می‌شود سریع‌تر بفهمی کدام پیام، تصویر یا هدیه بهتر عمل می‌کند.",
    },
    steps: [
      {
        title: "لیست همراهی‌ها را ببین",
        description: "وضعیت همراهی‌های فعال، در انتظار بررسی و پایان‌یافته را مشاهده کن.",
        visual: "campaign",
      },
      {
        title: "آمار عملکرد را بررسی کن",
        description: "بازدید، همراهی، ذخیره و نرخ تعامل را دنبال کن.",
        visual: "analytics",
      },
      {
        title: "درخواست‌ها را مدیریت کن",
        description: "به پیام‌ها و درخواست‌های کاربران پاسخ بده.",
        visual: "messages",
      },
      {
        title: "اطلاعات همراهی را بهبود بده",
        description: "در صورت نیاز توضیح، تصویر یا هدیه همراهی را بهتر کن.",
        visual: "form",
      },
      {
        title: "نتیجه نهایی را ثبت کن",
        description: "پس از پایان همراهی، خروجی و تجربه به‌دست‌آمده را بررسی کن.",
        visual: "review",
      },
    ],
    seo: {
      title: "آموزش مدیریت همراهی در رواج",
      description:
        "راهنمای مدیریت همراهی در رواج؛ بررسی آمار، پاسخ به همراهان، بهبود همراهی و پیگیری نتیجه نهایی.",
      keywords: ["مدیریت همراهی", "داشبورد همراهی", "همراهی رواج", "آموزش مدیریت همراهی"],
      canonical: "/guide/campaign-management",
      ogImage: "/images/guide/details/og-campaign-management.jpg",
    },
  },

  messages: {
    slug: "messages",
    eyebrow: "آموزش ارتباط",
    titlePrefix: "آموزش",
    titleHighlight: "گفت‌وگوها",
    titleSuffix: "در رواج",
    description:
      "با کاربران و همراهان در ارتباط باش، پیام‌ها را مدیریت کن و پاسخ‌گویی دقیق‌تری داشته باش.",
    audience: "مناسب همه کاربران",
    heroImage,
    heroAlt: "تصویرسازی آموزشی رواج برای گفت‌وگوها",
    primaryCta: { label: "رفتن به پیام‌ها", href: "/me?view=messages" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "ساده", icon: CheckCircle2 },
      { label: "ارتباط مستقیم", icon: MessageCircle },
      { label: "قابل پیگیری", icon: Eye },
    ],
    checklist: [
      { title: "لحن محترمانه", icon: MessageCircle, tone: "green" },
      { title: "پاسخ سریع", icon: CheckCircle2, tone: "violet" },
      { title: "پیگیری درخواست", icon: ClipboardCheck, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "پاسخ‌گویی سریع و شفاف، اعتماد کاربران را بیشتر می‌کند و احتمال همراهی را بالا می‌برد.",
    },
    steps: [
      {
        title: "لیست پیام‌ها را باز کن",
        description: "گفت‌وگوهای جدید و قدیمی را در یکجا ببین.",
        visual: "messages",
      },
      {
        title: "پیام را بخوان و پاسخ بده",
        description: "با لحن مناسب، کوتاه و واضح پاسخ بده.",
        visual: "messages",
      },
      {
        title: "درخواست را پیگیری کن",
        description: "اگر کاربر سوال یا نیاز مشخصی دارد، آن را تا رسیدن به نتیجه دنبال کن.",
        visual: "review",
      },
      {
        title: "اطلاعات تکمیلی بفرست",
        description: "در صورت نیاز تصویر، توضیح یا روش خرید را ارسال کن.",
        visual: "gallery",
      },
      {
        title: "وضعیت ارتباط را مدیریت کن",
        description: "پیام‌ها را مرتب نگه دار تا هیچ درخواستی از دست نرود.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش گفت‌وگوها در رواج",
      description:
        "راهنمای استفاده از گفت‌وگوها در رواج؛ خواندن پیام‌ها، پاسخ‌گویی، پیگیری درخواست‌ها و مدیریت ارتباط با کاربران.",
      keywords: ["گفت‌وگو در رواج", "پیام‌های رواج", "آموزش پیام‌ها", "ارتباط با کاربران"],
      canonical: "/guide/messages",
      ogImage: "/images/guide/details/og-messages.jpg",
    },
  },

  "support-products": {
    slug: "support-products",
    eyebrow: "آموزش همراهی",
    titlePrefix: "آموزش",
    titleHighlight: "همراهی با محصولات",
    titleSuffix: "در رواج",
    description:
      "محصول‌های مورد علاقه‌ات را دنبال کن، همراهی کن و از وضعیت آن‌ها باخبر بمان.",
    audience: "مناسب کاربران",
    heroImage,
    heroAlt: "تصویرسازی آموزشی رواج برای همراهی با محصولات",
    primaryCta: { label: "مشاهده محصولات", href: "/products" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "ساده", icon: CheckCircle2 },
      { label: "مناسب کاربران", icon: UsersRound },
      { label: "قابل پیگیری", icon: Star },
    ],
    checklist: [
      { title: "انتخاب محصول", icon: ShoppingBag, tone: "green" },
      { title: "بررسی جزئیات", icon: Eye, tone: "violet" },
      { title: "پیگیری وضعیت", icon: Star, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "قبل از همراهی، توضیحات محصول، شرایط، تصاویر و روش ارتباط با سازنده را کامل بررسی کن.",
    },
    steps: [
      {
        title: "محصول موردنظر را پیدا کن",
        description: "در لیست محصولات جست‌وجو کن و محصول مناسب را انتخاب کن.",
        visual: "gallery",
      },
      {
        title: "جزئیات محصول را بررسی کن",
        description: "توضیحات، تصاویر، وضعیت و روش ارتباط را بخوان.",
        visual: "form",
      },
      {
        title: "محصول را دنبال کن",
        description: "اگر علاقه‌مند بودی، محصول را دنبال یا ذخیره کن.",
        visual: "review",
      },
      {
        title: "با سازنده ارتباط بگیر",
        description: "در صورت نیاز از مسیرهای ارتباطی اعلام‌شده سوالت را بپرس.",
        visual: "messages",
      },
      {
        title: "به‌روزرسانی‌ها را دنبال کن",
        description: "تغییر وضعیت و بازخوردهای محصول را بررسی کن.",
        visual: "analytics",
      },
    ],
    seo: {
      title: "آموزش همراهی با محصولات در رواج",
      description:
        "راهنمای همراهی با محصولات در رواج؛ پیدا کردن محصول، بررسی جزئیات، دنبال کردن، ارتباط با سازنده و پیگیری وضعیت.",
      keywords: ["همراهی با محصولات", "محصولات رواج", "دنبال کردن محصول", "راهنمای کاربران"],
      canonical: "/guide/support-products",
      ogImage: "/images/guide/details/og-support-products.jpg",
    },
  },

  payments: {
    slug: "payments",
    eyebrow: "آموزش مالی",
    titlePrefix: "آموزش",
    titleHighlight: "پرداخت‌ها و هدایا",
    titleSuffix: "در رواج",
    description:
      "سفارش‌ها، پرداخت‌ها و هدیه‌های مرتبط با همراهی‌ها را دقیق‌تر مدیریت کن.",
    audience: "مناسب کاربران و سازنده‌ها",
    heroImage,
    heroAlt: "تصویرسازی آموزشی رواج برای پرداخت‌ها و هدایا",
    primaryCta: { label: "مشاهده پرداخت‌ها", href: "/me?view=payments" },
    secondaryCta: { label: "بازگشت به راهنماها", href: "/guide" },
    badges: [
      { label: "امن", icon: ShieldCheck },
      { label: "قابل پیگیری", icon: Eye },
      { label: "شفاف", icon: CheckCircle2 },
    ],
    checklist: [
      { title: "بررسی مبلغ", icon: WalletCards, tone: "green" },
      { title: "مطالعه شرایط", icon: ClipboardCheck, tone: "violet" },
      { title: "پیگیری وضعیت", icon: BarChart3, tone: "amber" },
    ],
    note: {
      title: "نکته مهم",
      text: "پرداخت داخلی فقط برای نیازها و همراهی‌های منتخب فعال است؛ صفحه محصول درگاه داخلی ندارد. پیش از پرداخت، شرایط همان نیاز یا همراهی و امکان بازگشت وجه را کامل مطالعه کن.",
    },
    steps: [
      {
        title: "مبلغ و جزئیات را بررسی کن",
        description: "قبل از پرداخت، مبلغ، عنوان نیاز یا همراهی و شرایط آن را دوباره ببین.",
        visual: "payment",
      },
      {
        title: "روش پرداخت را انتخاب کن",
        description: "روش مناسب را انتخاب کن و پرداخت را در مسیر امن انجام بده.",
        visual: "pricing",
      },
      {
        title: "رسید را نگه دار",
        description: "پس از پرداخت، رسید و وضعیت سفارش را بررسی کن.",
        visual: "review",
      },
      {
        title: "هدیه یا مزیت را دنبال کن",
        description: "اگر همراهی شامل هدیه است، وضعیت دریافت یا فعال‌سازی را پیگیری کن.",
        visual: "payment",
      },
      {
        title: "در صورت مشکل، پشتیبانی بگیر",
        description: "اگر پرداخت یا هدیه مشکلی داشت، از مسیر پشتیبانی پیگیری کن.",
        visual: "messages",
      },
    ],
    seo: {
      title: "آموزش پرداخت‌ها و هدایا در رواج",
      description:
        "راهنمای پرداخت‌ها و هدایا در رواج؛ بررسی مبلغ، روش پرداخت، رسید، پیگیری هدیه و ارتباط با پشتیبانی.",
      keywords: ["پرداخت در رواج", "هدایا رواج", "راهنمای پرداخت", "سفارش در رواج"],
      canonical: "/guide/payments",
      ogImage: "/images/guide/details/og-payments.jpg",
    },
  },
};

const toneClasses: Record<ChecklistItem["tone"], string> = {
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  violet: "bg-violet-50 text-violet-700 ring-violet-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
};

const guideSlugs = [...Object.keys(guides), "needs", "hamrahi"];

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export function generateStaticParams() {
  return guideSlugs.map((slug) => ({ slug }));
}

function getGuide(slug: string) {
  if (slug === "needs") return guides.ideas;
  if (slug === "hamrahi") return guides.campaigns;
  return guides[slug];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);

  if (!guide) {
    // قالبِ سکشن «| رواج» را اضافه می‌کند؛ اینجا فقط بخشِ مخصوصِ صفحه را می‌دهیم.
    return {
      title: "راهنما پیدا نشد",
      robots: { index: false, follow: false },
    };
  }

  // برندِ تکراری را از تایتل حذف می‌کنیم تا قالبِ «%s | رواج» فقط یک‌بار «رواج» بگذارد.
  const cleanTitle = guide.seo.title.replace(/\s*\|\s*رواج\s*$/u, "").replace(/\s+در رواج\s*$/u, "").trim();
  return {
    metadataBase: new URL(SITE_URL),
    title: cleanTitle,
    description: guide.seo.description,
    keywords: guide.seo.keywords,
    alternates: {
      canonical: guide.seo.canonical,
    },
    authors: [{ name: "رواج" }],
    creator: "رواج",
    publisher: "رواج",
    category: "راهنما و آموزش",
    openGraph: {
      title: guide.seo.title,
      description: guide.seo.description,
      url: guide.seo.canonical,
      siteName: "رواج",
      type: "article",
      locale: "fa_IR",
      images: [
        {
          url: guide.seo.ogImage,
          width: 1200,
          height: 630,
          alt: guide.seo.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: guide.seo.title,
      description: guide.seo.description,
      images: [guide.seo.ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

function Badge({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <span className="group inline-flex cursor-default items-center gap-2 rounded-2xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-bold text-slate-700 shadow-sm shadow-violet-100/60 backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/70 sm:px-4 sm:text-sm">
      <Icon className="h-4 w-4 text-violet-600 transition duration-300 group-hover:scale-110 group-hover:rotate-6" aria-hidden="true" />
      {label}
    </span>
  );
}

function StepVisual({ type }: { type: VisualType }) {
  const baseCard = "rounded-xl border border-violet-100 bg-white shadow-sm shadow-violet-100/50";

  if (type === "gallery") {
    return (
      <div className={`${baseCard} p-3`}>
        <div className="mb-2 text-center text-[10px] font-black text-slate-500">افزودن عکس‌ها</div>
        <div className="grid grid-cols-4 gap-2">
          <div className="grid aspect-square place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400">
            <Plus className="h-5 w-5" aria-hidden="true" />
          </div>
          {[1, 2, 3].map((item) => (
            <div key={item} className="aspect-square rounded-lg bg-gradient-to-br from-amber-100 via-white to-violet-100 ring-1 ring-violet-100" />
          ))}
        </div>
      </div>
    );
  }

  if (type === "pricing") {
    return (
      <div className={`${baseCard} p-3`}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 rounded-lg bg-violet-50 px-3 py-2">
            <span className="text-[10px] font-bold text-slate-500">قیمت نمونه</span>
            <span className="rounded-lg bg-white px-6 py-1 text-[10px] font-bold text-slate-600">۴۵۰,۰۰۰</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-violet-50 px-3 py-2">
            <span className="text-[10px] font-bold text-slate-500">روش ارتباط</span>
            <span className="rounded-lg bg-white px-4 py-1 text-[10px] font-bold text-violet-700">پیام در رواج</span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <span className="h-8 rounded-lg bg-emerald-50 ring-1 ring-emerald-100" />
            <span className="h-8 rounded-lg bg-violet-50 ring-1 ring-violet-100" />
            <span className="h-8 rounded-lg bg-amber-50 ring-1 ring-amber-100" />
          </div>
        </div>
      </div>
    );
  }

  if (type === "review") {
    return (
      <div className={`${baseCard} p-4`}>
        <div className="rounded-xl bg-emerald-50 px-4 py-3 text-center ring-1 ring-emerald-100">
          <div className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-white">
            <Check className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-xs font-black text-emerald-700">ارسال شد</p>
          <p className="mt-1 text-[10px] font-semibold text-emerald-600">در انتظار بررسی تیم رواج</p>
        </div>
      </div>
    );
  }

  if (type === "analytics") {
    return (
      <div className={`${baseCard} p-3`}>
        <p className="mb-2 text-center text-[10px] font-semibold text-slate-500">نمونه نمایشی داشبورد؛ اعداد واقعی نیستند.</p>
        <div className="mb-3 grid grid-cols-4 gap-2">
          {["۱,۲۴۸", "۲۳۶", "۱۷۸", "۳۲"].map((value) => (
            <div key={value} className="rounded-lg bg-violet-50 px-2 py-2 text-center">
              <div className="text-xs font-black text-slate-700">{value}</div>
              <div className="mt-1 h-1 rounded-full bg-violet-200" />
            </div>
          ))}
        </div>
        <div className="flex h-16 items-end gap-1 rounded-xl bg-gradient-to-b from-white to-violet-50 p-2">
          {[20, 30, 28, 46, 35, 52, 44, 65, 58, 76].map((height, index) => (
            <span key={index} className="flex-1 rounded-t-full bg-violet-500/70" style={{ height: `${height}%` }} />
          ))}
        </div>
      </div>
    );
  }

  if (type === "messages") {
    return (
      <div className={`${baseCard} space-y-2 p-3`}>
        <div className="mr-auto w-3/4 rounded-2xl rounded-bl-md bg-violet-50 px-3 py-2 text-[10px] font-bold text-slate-500">
          سلام، درباره محصول سوال داشتم.
        </div>
        <div className="w-4/5 rounded-2xl rounded-br-md bg-emerald-50 px-3 py-2 text-[10px] font-bold text-emerald-700">
          سلام، خوشحال می‌شم راهنمایی‌تون کنم.
        </div>
        <div className="mr-auto h-8 w-1/2 rounded-2xl bg-violet-50" />
      </div>
    );
  }

  if (type === "payment") {
    return (
      <div className={`${baseCard} p-4`}>
        <div className="flex items-center justify-center gap-3">
          <span className="grid h-16 w-20 place-items-center rounded-2xl bg-violet-100 text-violet-700">
            <WalletCards className="h-8 w-8" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            {[1, 2, 3].map((item) => (
              <span key={item} className="block h-4 w-16 rounded-full bg-amber-300 ring-1 ring-amber-400/40" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (type === "campaign") {
    return (
      <div className={`${baseCard} p-3`}>
        <div className="mb-3 flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-600">
            <Rocket className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="h-3 flex-1 rounded-full bg-slate-100">
            <div className="h-full w-2/3 rounded-full bg-violet-500" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <span className="h-12 rounded-xl bg-violet-50" />
          <span className="h-12 rounded-xl bg-amber-50" />
          <span className="h-12 rounded-xl bg-emerald-50" />
        </div>
      </div>
    );
  }

  if (type === "idea") {
    return (
      <div className={`${baseCard} p-4`}>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <Lightbulb className="h-7 w-7" aria-hidden="true" />
        </div>
        <div className="mt-4 space-y-2">
          <div className="h-3 rounded-full bg-violet-100" />
          <div className="h-3 w-4/5 rounded-full bg-violet-100" />
          <div className="h-3 w-2/3 rounded-full bg-violet-100" />
        </div>
      </div>
    );
  }

  if (type === "profile") {
    return (
      <div className={`${baseCard} p-4`}>
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-violet-100 text-violet-700">
            <UserPlus className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="flex-1 space-y-2">
            <div className="h-3 rounded-full bg-violet-100" />
            <div className="h-3 w-3/4 rounded-full bg-violet-100" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <span className="h-8 rounded-xl bg-slate-50 ring-1 ring-violet-100" />
          <span className="h-8 rounded-xl bg-slate-50 ring-1 ring-violet-100" />
        </div>
      </div>
    );
  }

  return (
    <div className={`${baseCard} space-y-2 p-3`}>
      {["نام محصول", "دسته‌بندی", "توضیح کوتاه", "وضعیت محصول"].map((label, index) => (
        <div key={label} className="grid grid-cols-[1fr_3fr] items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
          <span className="text-[10px] font-bold text-slate-500">{label}</span>
          <span className={`h-3 rounded-full ${index === 3 ? "bg-emerald-200" : "bg-violet-100"}`} />
        </div>
      ))}
    </div>
  );
}

export default async function GuideTrainingPage({ params }: PageProps) {
  const { slug } = await params;
  const guide = getGuide(slug);

  if (!guide) {
    notFound();
  }

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: guide.seo.title,
      description: guide.seo.description,
      inLanguage: "fa-IR",
      url: `${SITE_URL}${guide.seo.canonical}`,
      isPartOf: {
        "@type": "WebSite",
        name: "رواج",
        url: SITE_URL,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: guide.seo.title,
      description: guide.seo.description,
      image: `${SITE_URL}${guide.heroImage}`,
      totalTime: "PT7M",
      step: guide.steps.map((step, index) => ({
        "@type": "HowToStep",
        position: index + 1,
        name: step.title,
        text: step.description,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "خانه",
          item: SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "راهنمای رواج",
          item: `${SITE_URL}/guide`,
        },
        {
          "@type": "ListItem",
          position: 3,
          name: guide.seo.title,
          item: `${SITE_URL}${guide.seo.canonical}`,
        },
      ],
    },
  ];

  return (
    <main lang="fa" dir="rtl" className="min-h-screen overflow-hidden bg-[#fbfbff] px-4 pb-12 pt-24 text-right [direction:rtl] sm:px-6 sm:pt-28 lg:px-8 lg:pt-28 xl:pt-28 2xl:pt-28">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="mx-auto max-w-7xl">
        <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-10 lg:[direction:ltr]">
          <aside dir="rtl" className="order-2 flex flex-col gap-5 lg:order-1">
            <div className="relative mx-auto w-full max-w-[22rem] lg:max-w-none">
              <Image
                src={guide.heroImage}
                alt={guide.heroAlt}
                width={620}
                height={620}
                priority
                className="h-auto w-full object-contain drop-shadow-[0_24px_55px_rgba(109,40,217,0.18)]"
              />
            </div>

            <section className="rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-lg shadow-violet-100/45 sm:p-5">
              <div className="mb-4 flex items-center justify-start gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700">
                  <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-black text-slate-950 sm:text-xl">
                  چک‌لیست قبل از ثبت
                </h2>
              </div>

              <ul className="space-y-3">
                {guide.checklist.map((item) => (
                  <li key={item.title} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-violet-100 bg-white px-3 py-2.5 text-sm font-bold text-slate-600 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:bg-violet-50">
                    <Check className="h-5 w-5 shrink-0 rounded-full bg-violet-100 p-1 text-violet-700 transition duration-300 group-hover:scale-110" aria-hidden="true" />
                    <span className="flex-1">{item.title}</span>
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-1 ${toneClasses[item.tone]}`}>
                      <item.icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="relative overflow-hidden rounded-[1.5rem] border border-violet-100 bg-gradient-to-br from-white via-violet-50/50 to-white p-4 shadow-lg shadow-violet-100/45 sm:p-5">
              <span className="absolute left-4 top-0 grid h-12 w-10 place-items-center rounded-b-2xl bg-violet-600 text-white shadow-lg shadow-violet-200">
                <Star className="h-5 w-5 fill-current" aria-hidden="true" />
              </span>
              <div className="flex items-start gap-3 pl-10">
                <span className="mt-8 grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                  <Lightbulb className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-black text-slate-950">
                    {guide.note.title}
                  </h2>
                  <p className="mt-3 text-sm font-medium leading-8 text-slate-600">
                    {guide.note.text}
                  </p>
                </div>
              </div>
            </section>
          </aside>

          <section dir="rtl" className="order-1 lg:order-2">
            <div className="mb-5 flex justify-center lg:justify-start">
              <span className="inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-violet-50/80 px-4 py-2 text-xs font-extrabold text-violet-700 shadow-sm shadow-violet-100 sm:text-sm">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                {guide.eyebrow}
              </span>
            </div>

            <h1 className="text-center text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl lg:text-right lg:text-5xl xl:text-6xl">
              {guide.titlePrefix}{" "}
              <span className="text-violet-700">{guide.titleHighlight}</span>{" "}
              {guide.titleSuffix}
            </h1>

            <p className="mx-auto mt-4 max-w-3xl text-center text-sm leading-7 text-slate-600 sm:text-base sm:leading-8 lg:mx-0 lg:text-right">
              {guide.description}
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5 lg:justify-start">
              {guide.badges.map((badge) => (
                <Badge key={badge.label} {...badge} />
              ))}
            </div>

            <div className="mt-6 space-y-3">
              {guide.steps.map((step, index) => (
                <article
                  key={step.title}
                  dir="ltr"
                  className="group grid gap-4 rounded-2xl border border-violet-100 bg-white p-4 text-center shadow-sm shadow-violet-100/50 transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-100 sm:grid-cols-[0.47fr_1fr_4.25rem] sm:items-center sm:p-4 sm:text-right"
                >
                  <div className="order-3 sm:order-1">
                    <StepVisual type={step.visual} />
                  </div>

                  <div dir="rtl" className="order-2 text-center sm:text-right">
                    <h2 className="text-lg font-black text-slate-950 sm:text-xl">
                      {step.title}
                    </h2>
                    <p className="mt-2 text-sm font-medium leading-7 text-slate-600">
                      {step.description}
                    </p>
                  </div>

                  <span className="order-1 mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 pt-0.5 text-center text-2xl font-black leading-none text-white shadow-lg shadow-amber-100 sm:order-3 sm:mx-0 sm:h-14 sm:w-14">
                    {index + 1}
                  </span>
                </article>
              ))}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <Link
                href={guide.secondaryCta.href}
                className="ravaj-back-link ravaj-back-link--wide w-full"
              >
                <ArrowRight aria-hidden="true" />
                <span>{guide.secondaryCta.label}</span>
              </Link>

              <Link
                href={guide.primaryCta.href}
                className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-violet-800"
              >
                {guide.primaryCta.label}
                <Plus className="h-5 w-5 transition duration-300 group-hover:rotate-90 group-hover:scale-110" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </article>
    </main>
  );
}
