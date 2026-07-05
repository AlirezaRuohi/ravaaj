import { ravajSearchItems } from "@/data/ravaj-search-data";
import { normalizeRavajBadge, normalizeRavajBadges } from "@/lib/ravaj-badges";

export type ProductKind = "website" | "app" | "physical" | "saas" | "ai" | "plugin" | "api" | "mvp" | "digital";
export type ProductStatus = "active" | "beta" | "building" | "ready" | "preorder" | "out-of-stock" | "prototype" | "stopped";

export type ProductImage = {
  src: string;
  alt: string;
  title: string;
};

export type ProductReaction = {
  key: string;
  label: string;
  count: string;
  icon: string;
};

export type ProductUpdate = {
  id?: string;
  title: string;
  type: string;
  date: string;
  description: string;
};

export type ProductBadge = {
  title: string;
  description?: string;
  imageUrl?: string;
  link?: string;
  type?: string;
};

export type ProductFaqItem = {
  question: string;
  answer: string;
};

export type DiscussionReply = {
  user: string;
  role?: string;
  text: string;
  time: string;
};

export type Discussion = {
  id?: string;
  user: string;
  role?: string;
  question: string;
  answer?: string;
  tags?: string[];
  time: string;
  likes: number;
  likedByMe?: boolean;
  isMine?: boolean;
  replies?: DiscussionReply[];
};

export type SimilarProduct = {
  name: string;
  tagline: string;
  rating: string;
  accent: string;
  slug?: string;
  icon?: string;
  cover?: string;
};

export type ProductDetail = {
  name: string;
  slug: string;
  tagline: string;
  /** توضیح کوتاهِ مخصوص هدر صفحه محصول؛ جدا از معرفی کامل. */
  shortDescription?: string;
  description: string;
  problem?: string;
  solution?: string;
  competitiveAdvantage?: string;
  faq?: ProductFaqItem[];
  kind: ProductKind;
  status: ProductStatus;
  category: string;
  subCategory: string;
  officialUrl: string;
  demoUrl: string;
  primaryCtaLabel?: string;
  primaryCtaUrl?: string;
  secondaryCtaLabel?: string;
  /** آیکون مستقل محصول؛ برای کارت‌های لندینگ و کنار نام محصول استفاده می‌شود. */
  icon?: string;
  introducedAt: string;
  lastUpdate: string;
  creator: {
    name: string;
    bio: string;
    avatarText: string;
    /** آواتارِ واقعیِ سازنده (عکس آپلودی/لوگو). اگر نباشد، گرادینت + avatarText. */
    avatarUrl?: string;
    rating: string;
    followers: string;
    products: string;
    responseRate: string;
    responseTime: string;
  };
  gallery: ProductImage[];
  /** ویدیوی محصول (آپلودی یا لینک) — در گالری کنار تصاویر نمایش داده می‌شود. */
  videoUrl?: string;
  stats: {
    supporters: string;
    followers: string;
    discussions: string;
    rank: string;
  };
  badges: Array<string | ProductBadge>;
  features: string[];
  suitableFor: string[];
  productInfo: { label: string; value: string }[];
  reactions: ProductReaction[];
  updates: ProductUpdate[];
  discussions: Discussion[];
  similarProducts: SimilarProduct[];
};

type ProductSummary = Pick<ProductDetail, "name" | "slug" | "tagline" | "kind" | "status" | "category"> & {
  primaryCtaLabel: string;
  cover: string;
};

type ProductMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

const nowLabel = "همین الان";

const baseReactions: ProductReaction[] = [
  { key: "interesting", label: "جالبه", count: "2431", icon: "😍" },
  { key: "use", label: "استفاده می‌کنم", count: "1336", icon: "👍" },
  { key: "buy", label: "می‌خرم", count: "893", icon: "🛒" },
  { key: "later", label: "بعداً بررسی می‌کنم", count: "762", icon: "⏱" },
  { key: "more", label: "اطلاعات بیشتری می‌خوام", count: "564", icon: "ℹ️" },
];

function gallery(slug: string, titles: string[]): ProductImage[] {
  return titles.map((title, index) => ({
    src: `/images/products/${slug}/${index + 1}.svg`,
    alt: `${title} - تصویر ${index + 1}`,
    title,
  }));
}

function galleryFromFiles(slug: string, items: Array<{ file: string; title: string }>): ProductImage[] {
  return items.map((item, index) => ({
    src: `/images/products/${slug}/${item.file}`,
    alt: `${item.title} - تصویر ${index + 1}`,
    title: item.title,
  }));
}

function creator(name: string, avatarText: string, bio: string): ProductDetail["creator"] {
  return {
    name,
    avatarText,
    bio,
    rating: "4.8",
    followers: "2.4 هزار",
    products: "3",
    responseRate: "96%",
    responseTime: "2 ساعت",
  };
}

function stats(rank: string): ProductDetail["stats"] {
  return {
    supporters: "1,873",
    followers: "986",
    discussions: "42",
    rank,
  };
}

function baseUpdates(productName: string): ProductUpdate[] {
  return [
    {
      title: `به‌روزرسانی صفحه ${productName}`,
      type: "بهبود صفحه",
      date: "۱۲ خرداد ۱۴۰۳",
      description: "اطلاعات محصول، تصاویر و بخش گفت‌وگوها برای تصمیم‌گیری بهتر کاربران کامل‌تر شد.",
    },
    {
      title: "اضافه شدن پاسخ سازنده به سوال‌های پرتکرار",
      type: "اعتمادسازی",
      date: "۴ خرداد ۱۴۰۳",
      description: "سازنده به سوال‌های رایج کاربران پاسخ داده تا ابهام‌ها قبل از اقدام اصلی کمتر شود.",
    },
  ];
}

function baseDiscussions(productName: string): Discussion[] {
  return [
    {
      id: `${productName}-q1`,
      user: "سارا محمدی",
      role: "کاربر",
      question: "برای شروع استفاده از این محصول دقیقاً باید از کجا اقدام کنم؟",
      answer: "از دکمه اصلی بالای صفحه وارد مسیر مناسب محصول شوید. اگر محصول فیزیکی باشد به صفحه خرید یا فروشنده می‌روید و اگر دیجیتال باشد دمو، وب‌سایت یا نصب اپلیکیشن نمایش داده می‌شود.",
      tags: ["سوال"],
      likes: 12,
      time: "۲ ساعت پیش",
    },
    {
      id: `${productName}-exp1`,
      user: "علی رضایی",
      role: "کاربر رواج",
      question: "به نظرم توضیح مناسب برای چه کسانی است خیلی به تصمیم‌گیری کمک می‌کند.",
      tags: ["تجربه استفاده"],
      likes: 8,
      time: "دیروز",
    },
    {
      id: `${productName}-support1`,
      user: "تیم سازنده",
      role: "سازنده",
      question: "اگر سوالی درباره راه‌اندازی، خرید یا تست محصول دارید، همین‌جا بپرسید.",
      tags: ["پشتیبانی"],
      likes: 5,
      time: "۳ روز پیش",
    },
  ];
}

function similarProducts(accentA = "from-violet-500 to-purple-600"): SimilarProduct[] {
  return [
    { name: "نمونه مشابه ۱", tagline: "محصولی مرتبط برای مقایسه سریع", rating: "4.6", accent: accentA },
    { name: "نمونه مشابه ۲", tagline: "گزینه‌ای هم‌دسته برای کاربران رواج", rating: "4.4", accent: "from-emerald-500 to-teal-600" },
    { name: "نمونه مشابه ۳", tagline: "محصولی با کاربرد نزدیک", rating: "4.3", accent: "from-orange-400 to-rose-500" },
  ];
}

function makeInfo(common: Array<{ label: string; value: string }>): ProductDetail["productInfo"] {
  return common;
}

export const testProducts: ProductDetail[] = [
  {
    name: "رزرویار",
    slug: "rezervyar",
    tagline: "وب‌سایت رزرو آنلاین میز برای کافه‌ها و رستوران‌ها",
    description: "رزرویار به رستوران‌ها و کافه‌ها کمک می‌کند رزرو میزها را آنلاین، ساده و منظم مدیریت کنند. کاربران می‌توانند میز دلخواه خود را انتخاب کنند و بدون تماس تلفنی درخواست رزرو ثبت کنند.",
    kind: "website",
    status: "active",
    category: "غذا و رستوران",
    subCategory: "وب‌سایت / سرویس",
    officialUrl: "https://rezervyar.ir",
    demoUrl: "https://rezervyar.ir/demo",
    primaryCtaLabel: "بازدید از وب‌سایت",
    primaryCtaUrl: "https://rezervyar.ir",
    secondaryCtaLabel: "مشاهده معرفی",
    introducedAt: "۲۸ اردیبهشت ۱۴۰۳",
    lastUpdate: "۱۲ خرداد ۱۴۰۳",
    creator: creator("تیم رزرویار", "RZ", "سازنده ابزارهای ساده برای مدیریت رزرو و ارتباط بهتر رستوران‌ها با مشتریان."),
    gallery: galleryFromFiles("rezervyar", [
      { file: "rezervyar-analytics.png", title: "تحلیل‌ها و گزارش‌ها" },
      { file: "rezervyar-booking-flow.png", title: "جریان رزرو آنلاین" },
      { file: "rezervyar-dashboard.png", title: "داشبورد مدیریت" },
      { file: "rezervyar-mobile.png", title: "نمای موبایل" },
      { file: "rezervyar-notifications.png", title: "اعلان‌ها و یادآوری‌ها" },
      { file: "rezervyar-search.png", title: "جستجو و فیلتر رزرو" },
    ]),
    stats: stats("7"),
    badges: ["محصول منتخب", "داغ امروز", "پاسخ‌گویی بالا"],
    features: ["رزرو آنلاین میز بدون تماس تلفنی", "نمایش ظرفیت میزها و زمان‌های آزاد", "یادآوری خودکار رزرو برای مشتری", "داشبورد مدیریت درخواست‌ها برای رستوران"],
    suitableFor: ["کافه‌ها و رستوران‌ها", "صاحبان کسب‌وکارهای غذایی", "مشتریانی که رزرو سریع می‌خواهند"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "وب‌سایت / سرویس" },
      { label: "دسته‌بندی", value: "غذا و رستوران" },
      { label: "وضعیت", value: "فعال" },
      { label: "مدل دسترسی", value: "رایگان برای کاربران / اشتراک برای کسب‌وکارها" },
      { label: "لینک رسمی", value: "rezervyar.ir" },
      { label: "پلتفرم", value: "وب" },
      { label: "زبان", value: "فارسی" },
      { label: "معرفی در رواج", value: "۲۸ اردیبهشت ۱۴۰۳" },
      { label: "آخرین آپدیت", value: "۱۲ خرداد ۱۴۰۳" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("رزرویار"),
    discussions: baseDiscussions("rezervyar"),
    similarProducts: similarProducts(),
  },
  {
    name: "سفرخرج",
    slug: "safar-kharj",
    tagline: "اپلیکیشن مدیریت هزینه سفر گروهی و شخصی",
    description: "سفرخرج کمک می‌کند هزینه‌های سفر را بین اعضای گروه تقسیم کنید، پرداخت‌ها را ببینید و بدانید هر نفر چقدر باید پرداخت کند یا دریافت کند.",
    kind: "app",
    status: "beta",
    category: "سفر و سبک زندگی",
    subCategory: "اپلیکیشن موبایل",
    officialUrl: "https://example.com/safar-kharj",
    demoUrl: "https://example.com/safar-kharj/demo",
    primaryCtaLabel: "مشاهده / نصب اپلیکیشن",
    primaryCtaUrl: "https://example.com/safar-kharj",
    introducedAt: "۵ خرداد ۱۴۰۳",
    lastUpdate: "۲۱ خرداد ۱۴۰۳",
    creator: creator("تیم سفرخرج", "SK", "تیمی کوچک برای ساخت ابزارهای سبک سفر و مدیریت هزینه‌های روزمره."),
    gallery: gallery("safar-kharj", ["اسکرین‌شات اپ", "تقسیم هزینه", "گزارش سفر"]),
    stats: stats("12"),
    badges: ["بتای فعال", "محبوب کاربران سفر", "بازخوردپذیر"],
    features: ["ثبت هزینه با چند لمس", "تقسیم خودکار بین اعضای سفر", "خروجی ساده برای تسویه حساب", "نمایش بدهکاری و طلبکاری هر نفر"],
    suitableFor: ["گروه‌های سفر", "خانواده‌ها", "دوستان و هم‌سفرها"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "اپلیکیشن موبایل" },
      { label: "دسته‌بندی", value: "سفر و سبک زندگی" },
      { label: "وضعیت", value: "بتا" },
      { label: "پلتفرم", value: "Android / iOS" },
      { label: "نسخه", value: "0.9.2" },
      { label: "مدل دسترسی", value: "فریمیوم" },
      { label: "لینک رسمی", value: "example.com/safar-kharj" },
      { label: "آخرین آپدیت", value: "۲۱ خرداد ۱۴۰۳" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("سفرخرج"),
    discussions: baseDiscussions("safar-kharj"),
    similarProducts: similarProducts("from-sky-500 to-indigo-600"),
  },
  {
    name: "مدیریار",
    slug: "modiryar",
    tagline: "SaaS ساده برای مدیریت کارها، مشتریان و تیم‌های کوچک",
    description: "مدیریار یک پنل تحت وب برای تیم‌های کوچک است که پیگیری کارها، مشتریان، وضعیت پروژه و یادآوری‌ها را در یک داشبورد ساده جمع می‌کند.",
    kind: "saas",
    status: "active",
    category: "ابزار کسب‌وکار",
    subCategory: "SaaS / ابزار تحت وب",
    officialUrl: "https://example.com/modiryar",
    demoUrl: "https://example.com/modiryar/demo",
    primaryCtaLabel: "مشاهده دمو",
    primaryCtaUrl: "https://example.com/modiryar/demo",
    introducedAt: "۱۸ اردیبهشت ۱۴۰۳",
    lastUpdate: "۱۷ خرداد ۱۴۰۳",
    creator: creator("تیم مدیریار", "MY", "سازنده ابزارهای مدیریتی سبک برای کسب‌وکارهای کوچک."),
    gallery: gallery("modiryar", ["پنل مدیریتی", "نمای کارها", "گزارش تیم"]),
    stats: stats("5"),
    badges: ["ابزار منتخب", "مناسب تیم‌ها", "آپدیت منظم"],
    features: ["داشبورد کارها", "مدیریت مشتریان", "یادآوری فعالیت‌ها", "گزارش پیشرفت پروژه"],
    suitableFor: ["تیم‌های کوچک", "فریلنسرها", "کسب‌وکارهای خدماتی"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "SaaS / ابزار تحت وب" },
      { label: "دسته‌بندی", value: "ابزار کسب‌وکار" },
      { label: "وضعیت", value: "فعال" },
      { label: "مدل قیمت‌گذاری", value: "پلن رایگان + اشتراک ماهانه" },
      { label: "پلتفرم", value: "وب" },
      { label: "لینک رسمی", value: "example.com/modiryar" },
      { label: "آخرین آپدیت", value: "۱۷ خرداد ۱۴۰۳" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("مدیریار"),
    discussions: baseDiscussions("modiryar"),
    similarProducts: similarProducts("from-cyan-500 to-blue-600"),
  },
  {
    name: "هوش‌یار فروش",
    slug: "hooshyar-foroosh",
    tagline: "ابزار هوش مصنوعی برای تولید پاسخ فروش و پیگیری مشتری",
    description: "هوش‌یار فروش با گرفتن توضیح محصول و نیاز مشتری، متن پیشنهادی برای پاسخ، پیگیری و معرفی محصول تولید می‌کند.",
    kind: "ai",
    status: "beta",
    category: "فروش و بازاریابی",
    subCategory: "ابزار هوش مصنوعی",
    officialUrl: "https://example.com/hooshyar-foroosh",
    demoUrl: "https://example.com/hooshyar-foroosh/demo",
    primaryCtaLabel: "تست ابزار",
    primaryCtaUrl: "https://example.com/hooshyar-foroosh/demo",
    introducedAt: "۲۲ خرداد ۱۴۰۳",
    lastUpdate: "۲۵ خرداد ۱۴۰۳",
    creator: creator("تیم هوش‌یار", "AI", "سازنده ابزارهای هوش مصنوعی برای تیم‌های کوچک فروش و پشتیبانی."),
    gallery: gallery("hooshyar-foroosh", ["نمونه خروجی", "فرم ورودی", "تحلیل پیام"]),
    stats: stats("15"),
    badges: ["بتای جذاب", "محصول AI", "نیازمند بازخورد"],
    features: ["تولید پاسخ فروش", "پیشنهاد پیام پیگیری", "خلاصه نیاز مشتری", "شخصی‌سازی لحن پیام"],
    suitableFor: ["تیم‌های فروش", "فروشگاه‌های آنلاین", "کسب‌وکارهای خدماتی"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "ابزار هوش مصنوعی" },
      { label: "دسته‌بندی", value: "فروش و بازاریابی" },
      { label: "وضعیت", value: "بتا" },
      { label: "ورودی", value: "توضیح محصول و پیام مشتری" },
      { label: "خروجی", value: "پاسخ پیشنهادی و متن پیگیری" },
      { label: "مدل دسترسی", value: "تست رایگان محدود" },
      { label: "لینک رسمی", value: "example.com/hooshyar-foroosh" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("هوش‌یار فروش"),
    discussions: baseDiscussions("hooshyar-foroosh"),
    similarProducts: similarProducts("from-fuchsia-500 to-violet-600"),
  },
  {
    name: "فاکتورینو",
    slug: "factorino",
    tagline: "وب‌سایت ساخت فاکتور سریع برای فریلنسرها و کسب‌وکارهای کوچک",
    description: "فاکتورینو به کاربر اجازه می‌دهد فاکتور ساده بسازد، آیتم‌ها را وارد کند و خروجی PDF آماده ارسال دریافت کند.",
    kind: "website",
    status: "active",
    category: "فریلنسری و کسب‌وکار",
    subCategory: "وب‌سایت ابزار مالی",
    officialUrl: "https://example.com/factorino",
    demoUrl: "https://example.com/factorino/demo",
    primaryCtaLabel: "بازدید از وب‌سایت",
    primaryCtaUrl: "https://example.com/factorino",
    introducedAt: "۱۰ خرداد ۱۴۰۳",
    lastUpdate: "۲۰ خرداد ۱۴۰۳",
    creator: creator("تیم فاکتورینو", "FI", "تیمی برای ساده‌سازی کارهای مالی روزمره فریلنسرها."),
    gallery: gallery("factorino", ["ساخت فاکتور", "خروجی PDF", "پنل ساده"]),
    stats: stats("9"),
    badges: ["کاربردی", "ساده و سریع", "مناسب فریلنسرها"],
    features: ["ساخت سریع فاکتور", "خروجی PDF", "قالب فارسی", "ذخیره اطلاعات مشتری"],
    suitableFor: ["فریلنسرها", "مشاورها", "کسب‌وکارهای کوچک"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "وب‌سایت ابزار مالی" },
      { label: "دسته‌بندی", value: "فریلنسری و کسب‌وکار" },
      { label: "وضعیت", value: "فعال" },
      { label: "مدل دسترسی", value: "رایگان / پولی" },
      { label: "خروجی", value: "PDF" },
      { label: "لینک رسمی", value: "example.com/factorino" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("فاکتورینو"),
    discussions: baseDiscussions("factorino"),
    similarProducts: similarProducts("from-emerald-500 to-lime-600"),
  },
  {
    name: "چراغ مطالعه لومان",
    slug: "luman-desk-lamp",
    tagline: "چراغ مطالعه فیزیکی با نور قابل تنظیم برای میز کار",
    description: "لومان یک چراغ مطالعه مینیمال برای میز کار است که نور گرم و سرد، پایه قابل تنظیم و طراحی سبک دارد.",
    kind: "physical",
    status: "ready",
    category: "خانه و سبک زندگی",
    subCategory: "محصول فیزیکی",
    officialUrl: "https://example.com/luman-desk-lamp",
    demoUrl: "https://example.com/luman-desk-lamp/details",
    primaryCtaLabel: "مشاهده جزئیات خرید",
    primaryCtaUrl: "https://example.com/luman-desk-lamp",
    introducedAt: "۲ خرداد ۱۴۰۳",
    lastUpdate: "۱۶ خرداد ۱۴۰۳",
    creator: creator("کارگاه لومان", "LU", "تولیدکننده محصولات مینیمال برای میز کار و فضای خانه."),
    gallery: gallery("luman-desk-lamp", ["عکس واقعی محصول", "زاویه کنار", "استفاده روی میز"]),
    stats: stats("18"),
    badges: ["تصاویر واقعی", "آماده فروش", "ارسال سریع"],
    features: ["نور قابل تنظیم", "پایه سبک", "مصرف کم", "طراحی مینیمال"],
    suitableFor: ["میز کار", "دانشجوها", "اتاق مطالعه"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "محصول فیزیکی" },
      { label: "دسته‌بندی", value: "خانه و سبک زندگی" },
      { label: "وضعیت", value: "آماده فروش" },
      { label: "قیمت", value: "۱,۲۹۰,۰۰۰ تومان" },
      { label: "موجودی", value: "محدود" },
      { label: "شهر ارسال", value: "تهران" },
      { label: "زمان ارسال", value: "۲ تا ۴ روز کاری" },
      { label: "ضمانت / مرجوعی", value: "۷ روز ضمانت سلامت" },
      { label: "لینک رسمی", value: "example.com/luman-desk-lamp" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("چراغ مطالعه لومان"),
    discussions: baseDiscussions("luman-desk-lamp"),
    similarProducts: similarProducts("from-amber-400 to-orange-500"),
  },
  {
    name: "کیف چرمی مینیمال",
    slug: "minimal-leather-bag",
    tagline: "کیف دست‌ساز چرمی برای استفاده روزمره و هدیه",
    description: "کیف چرمی مینیمال با طراحی ساده، دوخت دستی و امکان انتخاب رنگ برای سفارش شخصی‌سازی‌شده عرضه می‌شود.",
    kind: "physical",
    status: "preorder",
    category: "مد و اکسسوری",
    subCategory: "محصول دست‌ساز",
    officialUrl: "https://example.com/minimal-leather-bag",
    demoUrl: "https://example.com/minimal-leather-bag/preorder",
    primaryCtaLabel: "مشاهده شرایط پیش‌فروش",
    primaryCtaUrl: "https://example.com/minimal-leather-bag/preorder",
    introducedAt: "۸ خرداد ۱۴۰۳",
    lastUpdate: "۱۹ خرداد ۱۴۰۳",
    creator: creator("استودیو چرم مینیمال", "LB", "طراح و تولیدکننده محصولات چرمی دست‌ساز با تیراژ محدود."),
    gallery: gallery("minimal-leather-bag", ["نمای اصلی", "جزئیات دوخت", "رنگ‌بندی"]),
    stats: stats("23"),
    badges: ["دست‌ساز", "پیش‌فروش", "قابل شخصی‌سازی"],
    features: ["چرم طبیعی", "دوخت دستی", "رنگ‌بندی محدود", "امکان حک نام"],
    suitableFor: ["هدیه", "استفاده روزمره", "دوست‌داران محصولات دست‌ساز"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "محصول فیزیکی / دست‌ساز" },
      { label: "دسته‌بندی", value: "مد و اکسسوری" },
      { label: "وضعیت", value: "پیش‌فروش" },
      { label: "قیمت یا بازه قیمت", value: "۲ تا ۲.۸ میلیون تومان" },
      { label: "موجودی", value: "تولید سفارشی" },
      { label: "شهر ارسال", value: "اصفهان" },
      { label: "زمان ارسال", value: "۷ تا ۱۰ روز کاری" },
      { label: "رنگ / سایز", value: "مشکی، قهوه‌ای، عسلی" },
      { label: "لینک رسمی", value: "example.com/minimal-leather-bag" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("کیف چرمی مینیمال"),
    discussions: baseDiscussions("minimal-leather-bag"),
    similarProducts: similarProducts("from-stone-500 to-amber-700"),
  },
  {
    name: "کلیدیاب هوشمند",
    slug: "smart-key-finder",
    tagline: "گجت کوچک برای پیدا کردن کلید، کیف و وسایل روزمره",
    description: "کلیدیاب هوشمند با اتصال به موبایل، مکان تقریبی وسایل را نشان می‌دهد و با صدای هشدار کمک می‌کند وسیله گم‌شده را سریع‌تر پیدا کنید.",
    kind: "physical",
    status: "ready",
    category: "گجت و ابزار روزمره",
    subCategory: "گجت فیزیکی",
    officialUrl: "https://example.com/smart-key-finder",
    demoUrl: "https://example.com/smart-key-finder/video",
    primaryCtaLabel: "مشاهده جزئیات خرید",
    primaryCtaUrl: "https://example.com/smart-key-finder",
    introducedAt: "۱۵ خرداد ۱۴۰۳",
    lastUpdate: "۲۷ خرداد ۱۴۰۳",
    creator: creator("تیم گجتینو", "KF", "تیم طراحی گجت‌های کوچک برای کاربردهای روزمره."),
    gallery: gallery("smart-key-finder", ["نمای محصول", "اتصال به موبایل", "کاربرد روزمره"]),
    stats: stats("31"),
    badges: ["گجت کاربردی", "آماده فروش", "سازگار با موبایل"],
    features: ["هشدار صوتی", "اتصال بلوتوث", "باتری قابل تعویض", "اپلیکیشن همراه"],
    suitableFor: ["افراد پرمشغله", "مسافران", "کاربران موبایل"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "گجت فیزیکی" },
      { label: "دسته‌بندی", value: "گجت و ابزار روزمره" },
      { label: "وضعیت", value: "آماده فروش" },
      { label: "موجودی", value: "موجود" },
      { label: "سازگاری", value: "Android / iOS" },
      { label: "زمان ارسال", value: "۳ تا ۵ روز کاری" },
      { label: "ضمانت", value: "ضمانت سلامت کالا" },
      { label: "لینک رسمی", value: "example.com/smart-key-finder" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("کلیدیاب هوشمند"),
    discussions: baseDiscussions("smart-key-finder"),
    similarProducts: similarProducts("from-indigo-500 to-slate-700"),
  },
  {
    name: "پک دکور میز کار",
    slug: "desk-decor-pack",
    tagline: "پک فیزیکی مینیمال برای مرتب‌سازی و زیباسازی میز کار",
    description: "این پک شامل پایه یادداشت، نگهدارنده کابل، استند کوچک و چند آیتم دکور سبک برای میز کار است.",
    kind: "physical",
    status: "out-of-stock",
    category: "خانه و محل کار",
    subCategory: "پک فیزیکی",
    officialUrl: "https://example.com/desk-decor-pack",
    demoUrl: "https://example.com/desk-decor-pack/gallery",
    primaryCtaLabel: "خبرم کن وقتی موجود شد",
    primaryCtaUrl: "https://example.com/desk-decor-pack/notify",
    introducedAt: "۲۰ اردیبهشت ۱۴۰۳",
    lastUpdate: "۱ خرداد ۱۴۰۳",
    creator: creator("استودیو میزکار", "DP", "سازنده محصولات ساده برای نظم و زیبایی فضای کار."),
    gallery: gallery("desk-decor-pack", ["چیدمان روی میز", "محتویات بسته", "رنگ‌بندی"]),
    stats: stats("40"),
    badges: ["محبوب", "ناموجود", "در انتظار شارژ"],
    features: ["چیدمان آماده میز", "اقلام سبک و کاربردی", "رنگ‌بندی خنثی", "مناسب هدیه"],
    suitableFor: ["میز کار خانگی", "کارمندان", "هدیه سازمانی"],
    productInfo: makeInfo([
      { label: "نوع محصول", value: "محصول فیزیکی" },
      { label: "دسته‌بندی", value: "خانه و محل کار" },
      { label: "وضعیت", value: "ناموجود" },
      { label: "محتویات بسته", value: "۴ آیتم کاربردی" },
      { label: "شهر ارسال", value: "تهران" },
      { label: "زمان شارژ", value: "نامشخص" },
      { label: "لینک رسمی", value: "example.com/desk-decor-pack" },
    ]),
    reactions: baseReactions,
    updates: baseUpdates("پک دکور میز کار"),
    discussions: baseDiscussions("desk-decor-pack"),
    similarProducts: similarProducts("from-slate-500 to-zinc-700"),
  },
];

function normalizeProductDetailBadges(badges: ProductDetail["badges"], limit?: number): ProductDetail["badges"] {
  const seen = new Set<string>();
  const normalized: ProductDetail["badges"] = [];

  for (const badge of badges) {
    const title = typeof badge === "string" ? normalizeRavajBadge(badge) : normalizeRavajBadge(badge.title);
    if (!title || seen.has(title)) continue;
    seen.add(title);
    normalized.push(typeof badge === "string" ? title : { ...badge, title });
    if (limit && normalized.length >= limit) break;
  }

  return normalized;
}

const mutableProducts: ProductDetail[] = testProducts.map((product: ProductDetail) => ({
  ...product,
  badges: normalizeProductDetailBadges(product.badges, 3),
  discussions: [...product.discussions],
  reactions: product.reactions.map((reaction: ProductReaction) => ({ ...reaction })),
}));

export function listProducts(): ProductSummary[] {
  return mutableProducts.map((product) => ({
    name: product.name,
    slug: product.slug,
    tagline: product.tagline,
    kind: product.kind,
    status: product.status,
    category: product.category,
    primaryCtaLabel: product.primaryCtaLabel ?? "مشاهده محصول",
    cover: product.gallery[0]?.src ?? "",
  }));
}


const productSlugAliases: Record<string, string> = {
  "luman-lamp": "luman-desk-lamp",
  "smart-keyfinder": "smart-key-finder",
  "fittop": "fitop",
};

const manualProductSearchItems = {
  darsyar: { id: "darsyar", title: "درسیار", subtitle: "آموزش", description: "ابزار آموزشی سبک برای برنامه‌ریزی درس، تمرین و پیگیری پیشرفت یادگیری.", category: "apps", tags: ["آموزش", "کاربردی"], keywords: ["آموزش", "درس", "یادگیری"], views: 1680, comments: 58, growth: 14, popularity: 74, hasTrial: true },
  landino: { id: "landino", title: "لندینو", subtitle: "صفحه معرفی محصول", description: "ابزار ساخت صفحه معرفی محصول، فرم انتظار و کارت اشتراک برای سازنده‌های کوچک.", category: "websites", tags: ["کاربردی", "وبسایت"], keywords: ["لندینگ", "معرفی محصول", "سازنده"], views: 1420, comments: 44, growth: 11, popularity: 70, hasTrial: true },
  codesnap: { id: "codesnap", title: "کداسنپ", subtitle: "ابزار توسعه", description: "ابزار سریع برای ثبت، مستندسازی و اشتراک تکه‌کدهای کاربردی تیم‌های فنی.", category: "tools", tags: ["ابزار", "مدیریت کار تیمی"], keywords: ["کد", "توسعه", "مستندسازی"], views: 1260, comments: 39, growth: 10, popularity: 68, hasTrial: true },
  fitnote: { id: "fitnote", title: "فیت‌نوت", subtitle: "سلامت و برنامه‌ریزی", description: "دفترچه هوشمند برای ثبت عادت‌ها، تمرین‌ها و یادداشت‌های روزانه سلامت.", category: "apps", tags: ["اپلیکیشن", "کاربردی"], keywords: ["سلامت", "عادت", "تمرین"], views: 1180, comments: 36, growth: 9, popularity: 63, isFree: true },
  sharjino: { id: "sharjino", title: "شارژینو", subtitle: "مدیریت ساختمان", description: "محصول مرتبط با مدیریت شارژ، پرداخت‌ها و گزارش ماهانه ساختمان.", category: "websites", tags: ["کاربردی", "عرضه‌شده"], keywords: ["ساختمان", "شارژ", "پرداخت"], views: 980, comments: 31, growth: 8, popularity: 61, hasTrial: true },
  "hamyar-building": { id: "hamyar-building", title: "همیار ساختمان", subtitle: "ابزار مدیریت ساختمان", description: "ابزار ساده برای پیگیری پرداخت، درخواست‌های ساکنان و اطلاع‌رسانی ساختمان.", category: "tools", tags: ["کاربردی", "پیشنهادی"], keywords: ["ساختمان", "مدیریت", "ساکنان"], views: 870, comments: 27, growth: 7, popularity: 59, hasTrial: true },
  "modir-sakhtemoon": { id: "modir-sakhtemoon", title: "مدیرساختمون", subtitle: "SaaS ساختمان", description: "داشبورد مدیریت هزینه‌ها، اطلاعیه‌ها و گزارش‌های ماهانه برای مدیر ساختمان.", category: "saas", tags: ["کاربردی", "در حال رشد"], keywords: ["ساختمان", "SaaS", "گزارش"], views: 1050, comments: 33, growth: 12, popularity: 66, hasTrial: true },
} as const;

const generatedProductCache = new Map<string, ProductDetail>();

function normalizeProductSlug(slug: string) {
  return productSlugAliases[slug] ?? slug;
}

function searchItemKindToProductKind(category: string): ProductKind {
  if (category === "apps") return "app";
  if (category === "websites") return "website";
  if (category === "physical") return "physical";
  if (category === "ai") return "ai";
  return "saas";
}

function createGeneratedProduct(slug: string): ProductDetail | undefined {
  const item = ravajSearchItems.find((entry) => {
    const rawKind = entry.kind ?? entry.type ?? entry.itemType ?? entry.contentType;
    return entry.id === slug && (!rawKind || rawKind === "products" || rawKind === "product");
  }) ?? manualProductSearchItems[slug as keyof typeof manualProductSearchItems];

  if (!item) return undefined;
  const kind = searchItemKindToProductKind(item.category);
  // برخی آیتم‌های جست‌وجو این فیلدها را ندارند؛ دسترسی امن تا type union به خطا نخورد.
  const hasTrial = "hasTrial" in item ? Boolean((item as { hasTrial?: boolean }).hasTrial) : false;
  const isFree = "isFree" in item ? Boolean((item as { isFree?: boolean }).isFree) : false;
  const itemTags: string[] = [...((item.tags as readonly string[]) ?? [])];
  const product: ProductDetail = {
    name: item.title, slug: item.id, tagline: item.subtitle || item.description, description: item.description, kind, status: hasTrial ? "beta" : "active", category: item.subtitle || "محصول ایرانی", subCategory: item.category, officialUrl: `https://example.com/${item.id}`, demoUrl: `https://example.com/${item.id}/demo`, primaryCtaLabel: hasTrial ? "مشاهده نسخه آزمایشی" : isFree ? "شروع رایگان" : "مشاهده محصول", primaryCtaUrl: `https://example.com/${item.id}`, secondaryCtaLabel: "ذخیره در رواج", introducedAt: "خرداد ۱۴۰۵", lastUpdate: "خرداد ۱۴۰۵", creator: creator(`تیم ${item.title}`, item.title.slice(0, 2), "سازنده‌ای که محصول خود را برای کشف، بازخورد و رشد در رواج معرفی کرده است."), gallery: [{ src: `/images/products/${item.id}.webp`, alt: `${item.title} - تصویر محصول`, title: item.title }], stats: { supporters: new Intl.NumberFormat("en-US").format(item.views), followers: new Intl.NumberFormat("en-US").format(item.popularity * 10), discussions: new Intl.NumberFormat("en-US").format(item.comments), rank: String(Math.max(1, 100 - item.popularity)) }, badges: normalizeRavajBadges(itemTags.length ? itemTags : [hasTrial ? "نسخه آزمایشی" : "عرضه‌شده"], 3), features: ["معرفی‌شده در رواج برای دریافت بازخورد کاربران", "قابل بررسی، ذخیره و دنبال‌کردن توسط کاربران", "دارای مسیر ارتباط یا اقدام اصلی برای کاربر"], suitableFor: ["کاربران علاقه‌مند", "سازنده‌ها و تیم‌های کوچک", "کسب‌وکارهای ایرانی"], productInfo: makeInfo([{ label: "نوع محصول", value: item.subtitle || "محصول ایرانی" }, { label: "دسته‌بندی", value: item.category }, { label: "وضعیت", value: hasTrial ? "نسخه آزمایشی" : "عرضه‌شده" }, { label: "بازدید", value: new Intl.NumberFormat("fa-IR").format(item.views) }, { label: "تعامل", value: new Intl.NumberFormat("fa-IR").format(item.comments) }]), reactions: baseReactions, updates: baseUpdates(item.title), discussions: baseDiscussions(item.id), similarProducts: similarProducts(),
  };
  generatedProductCache.set(slug, product);
  return product;
}

export function getProductBySlug(slug: string): ProductDetail | undefined {
  const normalizedSlug = normalizeProductSlug(slug);
  const product = mutableProducts.find((item) => item.slug === normalizedSlug);
  if (product) return product;
  return generatedProductCache.get(slug) ?? createGeneratedProduct(slug);
}

export function getProductsByKind(kind: ProductKind): ProductSummary[] {
  return listProducts().filter((product) => product.kind === kind);
}

export function getProductsByStatus(status: ProductStatus): ProductSummary[] {
  return listProducts().filter((product) => product.status === status);
}

function incrementCount(count: string) {
  const numeric = Number(count.replace(/,/g, ""));
  if (Number.isNaN(numeric)) return count;
  return new Intl.NumberFormat("en-US").format(numeric + 1);
}

export function addReaction(slug: string, reactionKey: string): ProductMutationResult<ProductDetail["reactions"][number]> {
  const product = getProductBySlug(slug);
  if (!product) return { ok: false, error: "Product not found", status: 404 };

  const reaction = product.reactions.find((item: ProductReaction) => item.key === reactionKey);
  if (!reaction) return { ok: false, error: "Reaction not found", status: 404 };

  reaction.count = incrementCount(reaction.count);
  return { ok: true, data: reaction };
}

export function addDiscussion(slug: string, input: { question?: string; tag?: string; user?: string; role?: string }): ProductMutationResult<Discussion> {
  const product = getProductBySlug(slug);
  if (!product) return { ok: false, error: "Product not found", status: 404 };

  const question = input.question?.trim();
  if (!question) return { ok: false, error: "Question is required", status: 400 };

  const discussion: Discussion = {
    id: `${slug}-${Date.now()}`,
    user: input.user?.trim() || "کاربر رواج",
    role: input.role?.trim() || "کاربر",
    question,
    tags: [input.tag?.trim() || "سوال"],
    time: nowLabel,
    likes: 0,
    replies: [],
  };

  product.discussions = [discussion, ...product.discussions];
  product.stats.discussions = incrementCount(product.stats.discussions);
  return { ok: true, data: discussion };
}

export function addDiscussionReply(slug: string, discussionId: string, input: { text?: string; user?: string; role?: string }): ProductMutationResult<DiscussionReply> {
  const product = getProductBySlug(slug);
  if (!product) return { ok: false, error: "Product not found", status: 404 };

  const discussion = product.discussions.find((item: Discussion) => item.id === discussionId);
  if (!discussion) return { ok: false, error: "Discussion not found", status: 404 };

  const text = input.text?.trim();
  if (!text) return { ok: false, error: "Reply text is required", status: 400 };

  const reply: DiscussionReply = {
    user: input.user?.trim() || "کاربر رواج",
    role: input.role?.trim() || "کاربر",
    text,
    time: nowLabel,
  };

  discussion.replies = [reply, ...(discussion.replies ?? [])];
  return { ok: true, data: reply };
}
