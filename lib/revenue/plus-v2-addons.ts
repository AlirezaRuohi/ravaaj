import type { ComponentType, SVGProps } from "react";
import { BellRing, ChartNoAxesCombined, CircleOff, Crown, Database, FileText, Headset, Megaphone, MessageCircleMore, MessagesSquare, MessageSquareHeart, Rocket, SearchCheck, ShieldCheck, Sparkles, UserRoundPlus, UsersRound, Video } from "lucide-react";

export const PLUS_STORE_ASSETS_READY = false;

export const PLUS_STORE_IMAGE_BASE = "/images/rawag-plus";

export type AddonCategory = "discover" | "visibility" | "workspace" | "content" | "help";
export type AddonIcon = ComponentType<SVGProps<SVGSVGElement>>;
export type PlusAddon = {
  id: string;
  title: string;
  description: string;
  details: string;
  unit: string;
  category: AddonCategory;
  image: string;
  Icon: AddonIcon;
};

export const PLUS_ADDON_CATEGORIES: ReadonlyArray<{ id: "all" | AddonCategory; title: string }> = [
  { id: "all", title: "همه خدمات" },
  { id: "discover", title: "کشف و ارتباط" },
  { id: "visibility", title: "تبلیغات و دیده‌شدن" },
  { id: "workspace", title: "تیم و ابزارها" },
  { id: "content", title: "محتوا و برند" },
  { id: "help", title: "مشاوره و پشتیبانی" },
];

export const PLUS_ADDONS: ReadonlyArray<PlusAddon> = [
  { id: "ad-free", title: "حذف تبلیغات", description: "تجربه خلوت‌تر در رواج", details: "محتوای تبلیغاتی سایت برای حساب دارای دسترسی حذف می‌شود؛ نمایش اطلاعات ضروری و پیام‌های سیستمی همچنان برقرار است.", unit: "ماهانه یا سالانه", category: "discover", image: "addon-01-ad-free.webp", Icon: CircleOff },
  { id: "prelaunch-chat", title: "گفت‌وگوی پیش از لانچ", description: "ارتباط زودهنگام با سازنده", details: "در محصولاتی که سازنده این امکان را فعال کرده، پیش از لانچ رسمی با سازنده گفت‌وگو کن.", unit: "دسترسی ماهانه", category: "discover", image: "addon-02-prelaunch-chat.webp", Icon: MessagesSquare },
  { id: "partner-offers", title: "پیشنهادهای ویژه همکاران", description: "مزایای اختصاصی خرید", details: "دسترسی به پیشنهادهای تأییدشده همراه با شرایط استفاده، ظرفیت و مهلت هر پیشنهاد.", unit: "دسترسی ماهانه", category: "discover", image: "addon-03-partner-offers.webp", Icon: Sparkles },
  { id: "product-selection-guide", title: "راهنمای انتخاب محصول", description: "کمک برای انتخاب دقیق‌تر", details: "نیاز خودت را توضیح بده تا تیم رواج راهنمایی کند چه محصولی برایت مناسب‌تر است.", unit: "به ازای هر درخواست", category: "discover", image: "addon-04-product-selection-guide.webp", Icon: SearchCheck },
  { id: "personal-alerts", title: "اعلان‌های شخصی", description: "خبر از گزینه‌های متناسب", details: "برای حوزه علاقه و بودجه خودت اعلان دریافت کن؛ زمان و نحوه ارسال تابع تنظیمات ارتباطی است.", unit: "دسترسی ماهانه", category: "discover", image: "addon-05-personal-alerts.webp", Icon: BellRing },
  { id: "priority-support", title: "پشتیبانی اولویت‌دار", description: "رسیدگی با اولویت بیشتر", details: "در صف بررسی درخواست‌ها اولویت بالاتری داشته باش؛ این خدمت تضمین زمان پاسخ مشخص نیست.", unit: "دسترسی ماهانه", category: "help", image: "addon-06-priority-support.webp", Icon: Headset },
  { id: "content-boost", title: "بوست محتوا", description: "فرصت دیده‌شدن بیشتر", details: "برای محصول یا محتوای مورد تأیید یک بازه معرفی برجسته‌تر بگیر؛ نتیجه نهایی بازدید تضمین نمی‌شود.", unit: "بسته ۷ یا ۱۴ روزه", category: "visibility", image: "addon-07-content-boost.webp", Icon: Rocket },
  { id: "feedback-forms-reactions", title: "واکنش و فرم بازخورد", description: "شناخت بهتر نظر کاربران", details: "گزینه‌های واکنش و سؤال‌های بازخورد را روی محتوای مجاز فعال کن و پاسخ‌ها را ببین.", unit: "ماهانه برای هر محتوا", category: "workspace", image: "addon-08-feedback-forms-reactions.webp", Icon: MessageSquareHeart },
  { id: "advanced-conversation-management", title: "مدیریت گفت‌وگوها", description: "پیگیری منظم تعاملات", details: "ابزارهای نظم‌دهی، برچسب‌گذاری و پاسخ‌های آماده برای گفت‌وگوهای فضای کاری.", unit: "ماهانه برای فضای کاری", category: "workspace", image: "addon-09-advanced-conversation-management.webp", Icon: MessageCircleMore },
  { id: "advanced-analytics-report", title: "آمار و گزارش پیشرفته", description: "تصمیم بهتر با داده", details: "تحلیل پیشرفته عملکرد محتوای مجاز، روندها و خروجی گزارش در بازه اشتراک.", unit: "ماهانه برای فضای کاری", category: "workspace", image: "addon-10-advanced-analytics-report.webp", Icon: ChartNoAxesCombined },
  { id: "special-badges-themes", title: "نشان‌ها و طرح‌های ویژه", description: "ظاهر متفاوت برای برندت", details: "امکان استفاده از گزینه‌های بصری و نشان‌های اختصاصی تأییدشده رواج.", unit: "دسترسی ماهانه", category: "content", image: "addon-11-special-badges-themes.webp", Icon: Crown },
  { id: "linkedin-introduction", title: "معرفی در لینکدین", description: "معرفی حرفه‌ای محصول", details: "درخواست یک محتوای معرفی برای کانال لینکدین رواج؛ انتشار تابع بررسی و تأیید محتوای نهایی است.", unit: "هر پست", category: "content", image: "addon-12-linkedin-introduction.webp", Icon: UsersRound },
  { id: "article-with-link", title: "مقاله معرفی با لینک", description: "روایت مفصل‌تر محصول", details: "سفارش مقاله اختصاصی برای معرفی محصول همراه با لینک مرتبط، پس از بررسی تیم محتوا.", unit: "هر مقاله", category: "content", image: "addon-13-article-with-link.webp", Icon: FileText },
  { id: "followers-campaign", title: "کمپین دنبال‌کنندگان", description: "معرفی به مخاطب علاقه‌مند", details: "ثبت درخواست کمپین برای مخاطبان واجد شرایط و دارای رضایت دریافت پیام؛ ظرفیت و ارسال قابل گزارش است.", unit: "هر کمپین و ظرفیت", category: "visibility", image: "addon-14-followers-campaign.webp", Icon: Megaphone },
  { id: "message-credit", title: "اعتبار پیامکی", description: "اعتبار ارسال ارتباطی", details: "افزودن اعتبار پیامک به سقف مجاز ارسال؛ مصرف فقط برای پیام‌های مجاز و مطابق رضایت مخاطب است.", unit: "بسته مصرفی", category: "visibility", image: "addon-15-message-credit.webp", Icon: BellRing },
  { id: "extra-member", title: "عضو اضافه", description: "همکاری با تیم بزرگ‌تر", details: "یک جایگاه اضافه برای عضو دارای حساب و سطح دسترسی مشخص در فضای کاری.", unit: "هر عضو در ماه", category: "workspace", image: "addon-16-extra-member.webp", Icon: UserRoundPlus },
  { id: "extra-media-space", title: "فضای رسانه اضافه", description: "جای بیشتر برای فایل‌ها", details: "افزودن حجم مجاز به فضای رسانه همان فضای کاری در طول دوره انتخابی.", unit: "بسته حجم ماهانه", category: "workspace", image: "addon-17-extra-media-space.webp", Icon: Database },
  { id: "launch-growth-review-session", title: "جلسه بررسی لانچ یا رشد", description: "مشاوره متناسب با مرحله کار", details: "رزرو جلسه با تیم رواج برای بررسی برنامه عرضه یا معرفی محصول بر اساس ظرفیت آزاد.", unit: "جلسه ۲۰ یا ۴۵ دقیقه‌ای", category: "help", image: "addon-18-launch-growth-review-session.webp", Icon: Video },
];
