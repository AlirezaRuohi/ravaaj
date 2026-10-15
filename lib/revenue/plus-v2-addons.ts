import type { LucideIcon } from "lucide-react";
import { BellRing, ChartNoAxesCombined, CircleOff, Crown, Database, FileText, Headset, Megaphone, MessageCircleMore, MessagesSquare, MessageSquareHeart, Rocket, SearchCheck, ShieldCheck, BadgePercent, UserRoundPlus, UsersRound, Video } from "lucide-react";

export const PLUS_STORE_ASSETS_READY = true;

export const PLUS_STORE_IMAGE_BASE = "/images/rawag-plus";

export type AddonCategory = "discover" | "visibility" | "workspace" | "content" | "help";
export type AddonIcon = LucideIcon;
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
  { id: "ad-free", title: "حذف تبلیغات", description: "محصول‌ها را ببین، نه شلوغی‌های دوروبرشان", details: "اگر موقع جست‌وجوی محصول تمرکز بیشتری می‌خواهی، این خدمت جایگاه‌های تبلیغاتیِ مشمول را از نمایش حساب دارای دسترسی حذف می‌کند. اعلان‌های ضروری و پیام‌های مربوط به حساب همچنان باقی می‌مانند.", unit: "ماهانه یا سالانه", category: "discover", image: "addon-01-ad-free.webp", Icon: CircleOff },
  { id: "prelaunch-chat", title: "گفت‌وگوی پیش از لانچ", description: "قبل از عرضه، سؤال‌هایت را از سازنده بپرس", details: "برای محصولی که هنوز عرضه نشده سؤال داری؟ اگر سازنده گفت‌وگوی پیش از لانچ را فعال کرده باشد، می‌توانی از مسیر رواج با او ارتباط بگیری و موضوع را مستقیم پیگیری کنی.", unit: "دسترسی ماهانه", category: "discover", image: "addon-02-prelaunch-chat.webp", Icon: MessagesSquare },
  { id: "partner-offers", title: "پیشنهادهای ویژه همکاران", description: "قبل از تصمیم، پیشنهادهای ویژه را هم ببین", details: "پیشنهادهای تأییدشده همکاران را با شرایط واقعی استفاده، زمان اعتبار و ظرفیت هر مورد مرور کن تا بدانی کدام پیشنهاد به کارت می‌آید.", unit: "دسترسی ماهانه", category: "discover", image: "addon-03-partner-offers.webp", Icon: BadgePercent },
  { id: "product-selection-guide", title: "راهنمای انتخاب محصول", description: "بین چند گزینه گیر کردی؟ راهنمایی بگیر", details: "نیاز، بودجه و اولویت‌هایت را توضیح بده تا تیم رواج گزینه‌های مرتبط را بررسی کند و راهنمایی متناسب با اطلاعاتی که داده‌ای ارائه دهد.", unit: "به ازای هر درخواست", category: "discover", image: "addon-04-product-selection-guide.webp", Icon: SearchCheck },
  { id: "personal-alerts", title: "اعلان‌های شخصی", description: "محصول‌های مرتبط را راحت‌تر دنبال کن", details: "لازم نیست هر روز همه صفحه‌ها را زیرورو کنی. علاقه‌ها و محدوده بودجه‌ات را مشخص کن تا وقتی مورد مرتبطی شناسایی شد، از مسیرهای ارتباطی مجاز باخبر شوی.", unit: "دسترسی ماهانه", category: "discover", image: "addon-05-personal-alerts.webp", Icon: BellRing },
  { id: "priority-support", title: "پشتیبانی اولویت‌دار", description: "درخواست مهمت را در صف اولویت قرار بده", details: "اگر برای استفاده از امکانات رواج به کمک نیاز داری، درخواست‌های مشمول این خدمت با اولویت بیشتری بررسی می‌شوند. زمان پاسخ یا رفع قطعی مشکل تضمین نمی‌شود.", unit: "دسترسی ماهانه", category: "help", image: "addon-06-priority-support.webp", Icon: Headset },
  { id: "content-boost", title: "بوست محتوا", description: "برای دیده‌شدن محتوات، جایگاه مشخص بگیر", details: "برای محصول یا محتوای تأییدشده‌ات درخواست نمایش برجسته در یک بازه مشخص ثبت کن. جایگاه و زمان اجرا به بررسی و ظرفیت بستگی دارد؛ تعداد بازدید یا فروش تضمین نمی‌شود.", unit: "بسته ۷ یا ۱۴ روزه", category: "visibility", image: "addon-07-content-boost.webp", Icon: Rocket },
  { id: "feedback-forms-reactions", title: "واکنش و فرم بازخورد", description: "حدس نزن؛ از مخاطبت بازخورد بگیر", details: "برای محتوای مجاز واکنش‌های انتخابی و فرم بازخورد تعریف کن تا نظرات ثبت‌شده را منظم‌تر ببینی و تصمیم بعدی را بر اساس پاسخ‌های واقعی بگیری.", unit: "ماهانه برای هر محتوا", category: "workspace", image: "addon-08-feedback-forms-reactions.webp", Icon: MessageSquareHeart },
  { id: "advanced-conversation-management", title: "مدیریت گفت‌وگوها", description: "گفت‌وگوهای تیم را گم نکن", details: "وقتی پیام‌ها زیاد می‌شوند، برچسب‌گذاری، دسته‌بندی و پاسخ‌های آماده کمک می‌کنند گفت‌وگوهای مجاز فضای کاری را منظم‌تر پیگیری کنی.", unit: "ماهانه برای فضای کاری", category: "workspace", image: "addon-09-advanced-conversation-management.webp", Icon: MessageCircleMore },
  { id: "advanced-analytics-report", title: "آمار و گزارش پیشرفته", description: "ببین کدام محتوا بیشتر توجه گرفته", details: "به‌جای تکیه بر حدس، روند بازدید و تعامل محتوای مجاز را در بازه‌های پشتیبانی‌شده بررسی کن و از داده‌های قابل ثبت، گزارش بگیر.", unit: "ماهانه برای فضای کاری", category: "workspace", image: "addon-10-advanced-analytics-report.webp", Icon: ChartNoAxesCombined },
  { id: "special-badges-themes", title: "نشان‌ها و طرح‌های ویژه", description: "برای صفحه محصولت ظاهر متفاوتی بساز", details: "از نشان‌ها و قالب‌های بصری تأییدشده رواج برای متمایزکردن ظاهر صفحه یا نمایه تحت پوشش استفاده کن؛ این نشان‌ها به معنی تأیید کیفیت یا هویت نیستند.", unit: "دسترسی ماهانه", category: "content", image: "addon-11-special-badges-themes.webp", Icon: Crown },
  { id: "linkedin-introduction", title: "معرفی در لینکدین", description: "محصولت را به زبان مخاطب حرفه‌ای معرفی کن", details: "اطلاعات واقعی محصولت را بفرست تا درخواست یک پست معرفی در لینکدین رواج بررسی شود. انتشار فقط پس از تأیید محتوا و با توجه به ظرفیت انجام می‌شود.", unit: "هر پست", category: "content", image: "addon-12-linkedin-introduction.webp", Icon: UsersRound },
  { id: "article-with-link", title: "مقاله معرفی با لینک", description: "داستان محصولت را مفصل‌تر تعریف کن", details: "اگر چند خط معرفی کافی نیست، درخواست مقاله‌ای اختصاصی درباره محصولت ثبت کن. پس از بررسی تیم محتوا، امکان درج لینک مرتبط و انتشار طبق سیاست رواج مشخص می‌شود.", unit: "هر مقاله", category: "content", image: "addon-13-article-with-link.webp", Icon: FileText },
  { id: "followers-campaign", title: "کمپین دنبال‌کنندگان", description: "محتوایت را به مخاطب علاقه‌مند معرفی کن", details: "برای محصول تأییدشده‌ات کمپینی با ظرفیت مشخص درخواست بده. اطلاع‌رسانی فقط به دنبال‌کنندگان واجد شرایط و دارای رضایت لازم انجام می‌شود.", unit: "هر کمپین و ظرفیت", category: "visibility", image: "addon-14-followers-campaign.webp", Icon: Megaphone },
  { id: "message-credit", title: "اعتبار پیامکی", description: "برای پیامک‌های مجاز، اعتبار بیشتری داشته باش", details: "وقتی زیرساخت ارسال آماده شد، می‌توانی بسته اعتبار پیامک متناسب با مصرفت بگیری و آن را فقط برای ارتباطات مجاز و مطابق رضایت مخاطب استفاده کنی.", unit: "بسته مصرفی", category: "visibility", image: "addon-15-message-credit.webp", Icon: BellRing },
  { id: "extra-member", title: "عضو اضافه", description: "کار را تنها جلو نبر؛ هم‌تیمی اضافه کن", details: "اگر برای مدیریت محصول یا پاسخ‌گویی به همکار بیشتری نیاز داری، یک جایگاه عضو به فضای کاری خودت اضافه کن و نقش و دسترسی او را مشخص کن.", unit: "هر عضو در ماه", category: "workspace", image: "addon-16-extra-member.webp", Icon: UserRoundPlus },
  { id: "extra-media-space", title: "فضای رسانه اضافه", description: "برای فایل‌های محصولت جای بیشتری داشته باش", details: "وقتی عکس‌ها و رسانه‌های فضای کاری به سقف مجاز نزدیک می‌شوند، بسته حجم اضافه کمک می‌کند فایل‌های مجاز بیشتری نگه داری؛ محدودیت هر فایل همچنان برقرار است.", unit: "مگابایت حجم اضافه", category: "workspace", image: "addon-17-extra-media-space.webp", Icon: Database },
  { id: "launch-growth-review-session", title: "جلسه بررسی لانچ یا رشد", description: "برای قدم بعدی محصولت، با تیم رواج مشورت کن", details: "قبل از لانچ یا در مسیر معرفی محصول سؤال داری؟ درخواست جلسه ۲۰ یا ۴۵ دقیقه‌ای ثبت کن تا با توجه به ظرفیت، درباره برنامه و چالش‌هایت گفت‌وگو شود.", unit: "جلسه ۲۰ یا ۴۵ دقیقه‌ای", category: "help", image: "addon-18-launch-growth-review-session.webp", Icon: Video },
];
