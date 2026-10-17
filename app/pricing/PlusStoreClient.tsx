"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, CircleHelp, Clock3, Crown, Info,
  LayoutGrid, LockKeyhole, Search, ShieldCheck, Compass, BadgeCheck, X
} from "lucide-react";
import { PLUS_V2_PLANS, PLUS_V2_MONTHLY_PRICES_TOMAN, type PaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import {
  PLUS_ADDONS, PLUS_ADDON_CATEGORIES,
  PLUS_STORE_IMAGE_BASE, type AddonCategory, type PlusAddon
} from "@/lib/revenue/plus-v2-addons";
import { PLUS_ADDON_EXPLANATIONS } from "@/lib/revenue/plus-v2-addon-explanations";
import type { PlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import styles from "./plus-store.module.css";

type PeriodOption = { months: 1 | 3 | 6 | 12; label: string };
export type PublicPlanPrice = { planKey: string; termMonths: number; amount: number };
export type PublicAddonPrice = { code: string; amount: number };
const PERIODS: readonly PeriodOption[] = [
  { months: 1, label: "۱ ماهه" },
  { months: 3, label: "۳ ماهه" },
  { months: 6, label: "۶ ماهه" },
  { months: 12, label: "۱ ساله" },
];

const TIER_DISPLAY: ReadonlyArray<{
  key: PaidPlusV2PlanKey;
  label: string;
  subtitle: string;
  image: string;
  fallback: string;
  short: string;
  popular?: boolean;
  bullets: readonly string[];
}> = [
  {
    key: "discover",
    label: "برای انتخاب آگاهانه‌تر",
    subtitle: "قبل از انتخاب، بیشتر بدان",
    image: "plans/plan-discover-icon.webp",
    fallback: "/images/ravaj-promo-cards/need-lightbulb.webp",
    short: "بین چند محصول مرددی؟ پیشنهادها را بررسی کن و در محصولاتی که امکانش فعال است، مستقیم از سازنده بپرس.",
    bullets: [
      "گفت‌وگوی پیش از لانچ در محصولات فعال",
      "پیشنهادهای ویژه و اختصاصی همکاران",
      "۱ درخواست راهنمای انتخاب در ماه",
      "اعلان شخصی متناسب با علاقه و بودجه",
      "پشتیبانی اولویت‌دار",
      "۱ فضای کاری با ۱ عضو",
      "۳۰ مگابایت رسانه برای هر محتوا",
      "۵۰۰ مگابایت فضای رسانه مشترک",
    ],
  },
  {
    key: "growth",
    label: "برای ساختن و معرفی‌کردن",
    subtitle: "برای محصولت فقط به معرفی بسنده نکن",
    image: "plans/plan-growth-icon.webp",
    fallback: "/images/ravaj-promo-cards/purple-bag.webp",
    short: "می‌خواهی بازخوردها را ببینی، گفت‌وگوها را مدیریت کنی و برای معرفی محصولت برنامه داشته باشی؟ این ابزارها را یک‌جا جمع کن.",
    popular: true,
    bullets: [
      "۱ فضای کاری با ۳ عضو، شامل مالک",
      "۶۰ مگابایت رسانه برای هر محتوا",
      "۱ گیگابایت فضای رسانه مشترک",
      "۴ واکنش انتخابی و فرم بازخورد",
      "مدیریت پیشرفته گفت‌وگوها",
      "آمار پیشرفته، خروجی گزارش و طرح ویژه",
      "۱ بوست هفت‌روزه برای هر خرید اشتراک",
      "۱ معرفی لینکدین برای هر خرید اشتراک",
      "۱ مقاله برای هر خرید اشتراک",
      "۲ کمپین در ماه تا مجموع ۵۰۰ ارسال",
      "۱ جلسه مشاوره ۲۰ دقیقه‌ای برای هر خرید اشتراک",
      "پشتیبانی اولویت‌دار",
    ],
  },
  {
    key: "peak",
    label: "برای تیم‌هایی با برنامه بزرگ‌تر",
    subtitle: "کشف و رشد، با ظرفیت بیشتر",
    image: "plans/plan-peak-icon.webp",
    fallback: "/images/ravaj-promo-cards/early-gifts.webp",
    short: "هم محصول مناسب را پیدا کن، هم کار تیم خودت را جلو ببر؛ امکانات کشف و رشد را با سهمیه‌های بالاتر کنار هم داشته باش.",
    bullets: [
      "تمام مزایای شخصی پلن کشف",
      "تمام ابزارهای فضای کاری پلن رشد",
      "۱ فضای کاری با ۵ عضو، شامل مالک",
      "۹۰ مگابایت رسانه برای هر محتوا",
      "۲ گیگابایت فضای رسانه مشترک",
      "۳ بوست هفت‌روزه برای هر خرید اشتراک",
      "۲ معرفی لینکدین برای هر خرید اشتراک",
      "۱ مقاله برای هر خرید اشتراک",
      "۶ کمپین در ماه تا مجموع ۲۰۰۰ ارسال",
      "۱ جلسه مشاوره ۴۵ دقیقه‌ای برای هر خرید اشتراک",
      "گزارش عملکرد هفتگی",
      "حذف تبلیغات و پشتیبانی اولویت‌دار",
    ],
  },
];

function numericFa(n: number) { return n.toLocaleString("fa-IR"); }
const REFERENCE_MONTHLY: Record<PaidPlusV2PlanKey, number> = { discover: 217_000, growth: 979_000, peak: 1_969_000 };
const SERVICE_ACTIONS: Readonly<Record<string, { href: string; label: string }>> = {
  "ad-free": { href: "/me/revenue/plus-v2/addons", label: "بررسی دسترسی حذف تبلیغات" },
  "prelaunch-chat": { href: "/products?status=building", label: "دیدن محصولات در حال ساخت" },
  "partner-offers": { href: "/me/revenue/plus-v2/discover", label: "مشاهده پیشنهادهای همکاران" },
  "priority-support": { href: "/me?view=support", label: "مراجعه به پشتیبانی" },
  "content-boost": { href: "/me/revenue/plus-v2/growth", label: "انتخاب محصول برای بوست" },
  "linkedin-introduction": { href: "/me/revenue/plus-v2/growth", label: "معرفی محصول در لینکدین" },
  "article-with-link": { href: "/me/revenue/plus-v2/growth", label: "آماده‌سازی مقاله معرفی" },
  "followers-campaign": { href: "/me/revenue/plus-v2/growth", label: "آماده‌سازی کمپین" },
  "launch-growth-review-session": { href: "/me/revenue/plus-v2/growth", label: "بررسی سهمیه جلسه" },
  "feedback-forms-reactions": { href: "/me/revenue/plus-v2", label: "تنظیم فرم بازخورد" },
  "advanced-analytics-report": { href: "/me/revenue/plus-v2", label: "مشاهده ابزارهای گزارش" },
};

function AddonCard({ addon, onOpen, hidden, enabled, price, ready }: { addon: PlusAddon; onOpen: (addon: PlusAddon) => void; hidden: boolean; enabled: boolean; price: number | null; ready: boolean }) {
  return (
    <article className={styles.addonCard} aria-label={addon.title} hidden={hidden}>
      <button
        type="button"
        className={styles.addonHitArea}
        onClick={() => onOpen(addon)}
        disabled={!enabled}
        aria-label={enabled ? `خرید و توضیحات ${addon.title}` : `${addon.title} فعلاً غیرفعال است`}
      >
        <span className={styles.addonTop}>
          <span className={styles.addonArtwork}>
            <Image src={`${PLUS_STORE_IMAGE_BASE}/addons/${addon.image}`} alt="" width={256} height={256} sizes="160px" loading="lazy" unoptimized />
          </span>
          <span className={styles.addonCopy}>
            <strong>{addon.title}</strong>
            <span>{addon.description}</span>
          </span>
        </span>
        <span className={styles.addonBottom}>
          <span className={styles.unit}>{addon.unit}{price !== null ? ` · پایه: ${numericFa(price)} تومان` : ""}{!ready ? " · در دست اقدام" : ""}</span>
          <span className={styles.detailsButton}>{enabled ? "خرید و توضیحات" : "فعلاً غیرفعال"} <ArrowLeft size={16} aria-hidden="true" /></span>
        </span>
      </button>
    </article>
  );
}

export default function PlusStoreClient({ states, prices, addonPrices }: {
  states: PlusPublicAddonStates;
  prices: PublicPlanPrice[];
  addonPrices: PublicAddonPrice[];
}) {
  const [periodMonths, setPeriodMonths] = useState<PeriodOption["months"]>(3);
  const [category, setCategory] = useState<"all" | AddonCategory>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedAddon, setSelectedAddon] = useState<PlusAddon | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closingRef = useRef(false);
  const closeAnimationRef = useRef<Animation | null>(null);

  const closeDetails = () => {
    const dialog = dialogRef.current;
    if (!dialog || closingRef.current) return;
    if (!dialog.open || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (dialog.open) dialog.close();
      setSelectedAddon(null);
      return;
    }
    closingRef.current = true;
    const animation = dialog.animate(
      [{ opacity: 1, transform: "translateY(0) scale(1)" },
       { opacity: 0, transform: "translateY(10px) scale(.985)" }],
      { duration: 160, easing: "ease-in", fill: "forwards" }
    );
    closeAnimationRef.current = animation;
    const finishClose = () => {
      if (closeAnimationRef.current !== animation) return;
      if (dialog.open) dialog.close();
      animation.cancel();
      closeAnimationRef.current = null;
      closingRef.current = false;
      setSelectedAddon(null);
    };
    void animation.finished.then(finishClose, finishClose);
  };

  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selectedAddon && !dialog.open) dialog.showModal();
    if (!selectedAddon && dialog.open) dialog.close();
  }, [selectedAddon]);

  const filteredAddons = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("fa-IR").replace(/ي/g, "ی").replace(/ك/g, "ک");
    return PLUS_ADDONS.filter((addon) =>
      states[addon.id]?.visible !== false &&
      (category === "all" || category === addon.category) &&
      (!normalized || [addon.title, addon.description, addon.details, addon.unit]
        .some((value) => value.toLocaleLowerCase("fa-IR").replace(/ي/g, "ی").replace(/ك/g, "ک").includes(normalized)))
    );
  }, [category, query, states]);
  const publicAddons = useMemo(() => PLUS_ADDONS.filter((addon) => states[addon.id]?.visible !== false), [states]);
  const matchingAddonIds = useMemo(() => new Set(filteredAddons.map((addon) => addon.id)), [filteredAddons]);

  return (
    <main dir="rtl" lang="fa" className={styles.page}>
      <div className={styles.heroShell}>
        <section className={styles.hero} aria-labelledby="rawag-plus-title">
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}><Compass size={17} aria-hidden="true" /> از پیدا کردن محصول تا بهتر معرفی کردنش</span>
            <h1 id="rawag-plus-title">دنبال محصول مناسبی؟ <span>یا می‌خواهی محصولت بهتر دیده شود؟</span></h1>
            <p>برای انتخاب محصول، گفت‌وگو و راهنمایی بیشتری می‌خواهی؟ یا برای معرفی محصول خودت، بازخورد و ابزار مدیریت لازم داری؟ تفاوت پلن‌ها را همین‌جا ببین و مسیر مناسب خودت را پیدا کن.</p>
            <div className={styles.heroActions}>
              <a className={styles.heroPrimary} href="#plus-plans">مقایسه پلن‌ها <ArrowLeft size={18} aria-hidden="true" /></a>
              <a className={styles.heroSecondary} href="#plus-addons">دیدن {numericFa(publicAddons.length)} خدمت <ArrowLeft size={16} aria-hidden="true" /></a>
            </div>
            <span className={styles.previewNote}><Info size={15} aria-hidden="true" /> فعلاً امکان خرید وجود ندارد؛ این صفحه برای آشنایی و مقایسه امکانات است.</span>
          </div>
          <div className={styles.heroVisual}>
            <div className={styles.heroGlow} aria-hidden="true" />
            <div className={styles.heroImage}>
              <Image
                src={`${PLUS_STORE_IMAGE_BASE}/banner/rawag-plus-hero-banner-object.webp`}
                alt="نماد رواج پلاس"
                fill
                priority
                sizes="(max-width: 639px) 82vw, (max-width: 1023px) 420px, (max-width: 1279px) 480px, 560px"
                style={{ objectFit: "contain" }}
              />
            </div>
          </div>
        </section>
      </div>
      <div className={styles.mainContainer}>
        <section id="plus-plans" className={styles.planSection} aria-labelledby="plans-title">
          <div className={styles.sectionTitle}>
            <span className={styles.kicker}>سه مسیر، سه انتخاب</span>
            <h2 id="plans-title">کدام پلن بیشتر به کارت می‌آید؟</h2>
            <p>اگر برای انتخاب محصول کمک می‌خواهی، از کشف شروع کن؛ اگر سازنده‌ای، رشد را ببین؛ اگر هر دو را با ظرفیت بیشتر می‌خواهی، اوج را مقایسه کن.</p>
          </div>
          <div className={styles.periodSwitch} role="group" aria-label="انتخاب دوره اشتراک">
            {PERIODS.map((period) => (
              <button
                key={period.months}
                type="button"
                className={periodMonths === period.months ? styles.periodActive : styles.period}
                aria-pressed={periodMonths === period.months}
                onClick={() => setPeriodMonths(period.months)}
              >{period.label}</button>
            ))}
          </div>
          <div className={styles.planGrid}>
            {TIER_DISPLAY.map((tier) => {
              const plan = PLUS_V2_PLANS[tier.key];
              return (
                <article key={tier.key} className={`${styles.planCard} ${styles[`plan_${tier.key}`]}`}>
                  {tier.popular && <div className={styles.popularMarker}><BadgeCheck size={15} aria-hidden="true" /> مناسب سازندگان</div>}
                  <div className={styles.planHead}>
                    <div>
                      <span className={styles.planFor}>{tier.label}</span>
                      <h3>{plan.name}</h3>
                      <p className={styles.planSubtitle}>{tier.subtitle}</p>
                    </div>
                    <div className={styles.planArtwork}>
                      <Image
                        src={`${PLUS_STORE_IMAGE_BASE}/${tier.image}`}
                        alt=""
                        width={114}
                        height={114}
                        sizes="96px"
                      />
                    </div>
                  </div>
                  <p className={styles.planDescription}>{tier.short}</p>
                  <div className={styles.priceLine}>
                    <span>دوره انتخابی: {PERIODS.find((p) => p.months === periodMonths)?.label}</span>
                    <span>قیمت مرجع کل دوره: <del>{numericFa(REFERENCE_MONTHLY[tier.key] * periodMonths)} تومان</del></span>
                    <strong>{(() => {
                      const approved = prices.find(p => p.planKey === tier.key && p.termMonths === periodMonths);
                      return approved
                        ? `مبلغ کل: ${numericFa(approved.amount)} تومان`
                        : periodMonths === 1
                          ? `قیمت مرجع: ${numericFa(PLUS_V2_MONTHLY_PRICES_TOMAN[tier.key])} تومان (در انتظار ثبت)`
                          : "قیمت کل این دوره هنوز در کاتالوگ تأیید نشده است";
                    })()}</strong>
                  </div>
                  <a href="/me/revenue/plus-v2/payment"
                    className={`${styles.planDisabled} cursor-pointer transition hover:border-violet-400 hover:text-violet-800 focus-visible:outline-2 focus-visible:outline-violet-600`}>
                    بررسی روش‌های پرداخت و وضعیت فعال‌سازی
                    <ArrowLeft size={16} aria-hidden="true" />
                  </a>
                  <div className={styles.featuresTitle}>با این پلن چه امکاناتی داری؟</div>
                  <ul className={styles.features}>
                    {tier.bullets.map((feature) => (
                      <li key={feature}><Check size={16} aria-hidden="true" /><span>{feature}</span></li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
          <p className={styles.scopeTip}><ShieldCheck size={17} aria-hidden="true" /> کشف برای حساب شخصی است، رشد به فضای کاری تعلق دارد و اوج هر دو نوع امکان را با هم پوشش می‌دهد.</p>
        </section>

        <section id="plus-addons" className={styles.addonsSection} aria-labelledby="addons-title">
          <div className={styles.sectionTitle}>
            <span className={styles.kicker}>یک امکان مشخص می‌خواهی؟</span>
            <h2 id="addons-title">ابزاری را انتخاب کن که واقعاً به کارت می‌آید</h2>
            <p>برای یک نیاز مشخص، شاید تمام امکانات یک پلن را لازم نداشته باشی. این خدمات را جداگانه بررسی کن و برای بررسی شرایط، درخواست ثبت کن؛ فروش و پرداخت هنوز فعال نیست.</p>
          </div>
          <div className={styles.shopToolbar}>
            <div className={styles.categoryBar} role="group" aria-label="دسته‌بندی خدمات جانبی">
              {PLUS_ADDON_CATEGORIES.map(({ id, title }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={category === id}
                  className={category === id ? styles.categoryActive : styles.category}
                  onClick={() => setCategory(id)}
                >{title}</button>
              ))}
            </div>
            <div className={styles.searchGroup}>
              <button
                ref={searchToggleRef}
                type="button"
                className={styles.searchToggle}
                onClick={() => { setSearchOpen((value) => !value); if (searchOpen) setQuery(""); }}
                aria-expanded={searchOpen}
                aria-controls="rawag-plus-addon-search-panel"
                aria-label={searchOpen ? "بستن جست‌وجوی خدمات" : "بازکردن جست‌وجوی خدمات"}
                title={searchOpen ? "بستن جست‌وجو" : "جست‌وجو"}
              >{searchOpen ? <X size={21} aria-hidden="true" /> : <Search size={21} aria-hidden="true" />}</button>
              <div id="rawag-plus-addon-search-panel" className={`${styles.searchBox} ${searchOpen ? styles.searchBoxOpen : ""}`} aria-hidden={!searchOpen}>
                  <label htmlFor="rawag-plus-addon-search" className={styles.visuallyHidden}>جست‌وجو میان خدمات جانبی</label>
                  <input
                    id="rawag-plus-addon-search"
                    ref={searchInput}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    type="search"
                    tabIndex={searchOpen ? 0 : -1}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setSearchOpen(false);
                        setQuery("");
                        searchToggleRef.current?.focus();
                      }
                    }}
                    placeholder="نام خدمت را جست‌وجو کن..."
                  />
                  {query && <button type="button" onClick={() => setQuery("")} aria-label="پاک‌کردن جست‌وجو"><X size={17} /></button>}
              </div>
            </div>
          </div>
          <div className={styles.count} aria-live="polite">
            <LayoutGrid size={15} aria-hidden="true" />
            {numericFa(filteredAddons.length)} خدمت {query ? "مطابق جست‌وجوی تو" : "در این دسته"}
          </div>
          <div className={styles.addonGrid} hidden={filteredAddons.length === 0}>
            {publicAddons.map((addon) => (
              <AddonCard key={addon.id} addon={addon} price={addonPrices.find(p => p.code === addon.id)?.amount ?? null} hidden={!matchingAddonIds.has(addon.id)} ready={states[addon.id]?.fulfillmentReady === true} enabled={states[addon.id]?.enabled !== false} onOpen={setSelectedAddon} />
            ))}
          </div>
          {filteredAddons.length === 0 && (
            <div className={styles.empty}>
              <CircleHelp size={28} aria-hidden="true" />
              <h3>خدمتی پیدا نشد</h3>
              <p>عبارت دیگری وارد کن یا همه دسته‌بندی‌ها را ببین.</p>
              <button type="button" onClick={() => { setQuery(""); setCategory("all"); }}>نمایش همه خدمات</button>
            </div>
          )}
          <dialog
            ref={dialogRef}
            className={styles.detailsDialog}
            onClose={() => { closeAnimationRef.current?.cancel(); closeAnimationRef.current = null; closingRef.current = false; setSelectedAddon(null); }}
            onCancel={(event) => { event.preventDefault(); closeDetails(); }}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeDetails();
            }}
            aria-labelledby="plus-addon-dialog-title"
            aria-describedby="plus-addon-dialog-description"
          >
            {selectedAddon && (
              <div className={styles.dialogContent}>
                <div className={styles.dialogTopBar}>
                  <span className={styles.dialogEyebrow}>خرید و توضیحات خدمت</span>
                  <button type="button" className={styles.dialogClose} onClick={closeDetails} aria-label="بستن جزئیات">
                    <X size={21} aria-hidden="true" />
                  </button>
                </div>
                <div className={styles.dialogHero}>
                  <div className={styles.dialogArtwork}>
                    <Image src={`${PLUS_STORE_IMAGE_BASE}/addons/${selectedAddon.image}`} alt="" width={256} height={256} sizes="160px" loading="eager" unoptimized />
                  </div>
                  <div>
                    <h3 id="plus-addon-dialog-title">{selectedAddon.title}</h3>
                    <p>{selectedAddon.description}</p>
                    <span className={styles.dialogUnit}>{selectedAddon.unit}{addonPrices.find(p => p.code === selectedAddon.id)
                      ? ` · قیمت پایه: ${numericFa(addonPrices.find(p => p.code === selectedAddon.id)!.amount)} تومان`
                      : ""}</span>
                  </div>
                </div>
                <div className={styles.dialogDescription}>
                  <strong>دقیقاً چه چیزی دریافت می‌کنی؟</strong>
                  <p id="plus-addon-dialog-description">{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.result}</p>
                </div>
                <div className={styles.dialogExplanation}>
                  <section className={styles.dialogDetailPanel} aria-label="امکانات و مزایا">
                    <h4>این خدمت شامل چه مواردی است؟</h4>
                    <ul className={styles.dialogBenefits}>
                      {PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.benefits.map((benefit) => (
                        <li key={benefit}><Check size={16} aria-hidden="true" /><span>{benefit}</span></li>
                      ))}
                    </ul>
                  </section>
                  <section className={styles.dialogDetailPanel} aria-label="نحوه دریافت و استفاده">
                    <h4>چطور دریافتش می‌کنی؟</h4>
                    <p>{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.steps}</p>
                  </section>
                  <section className={styles.dialogConditions} aria-label="شرایط و محدودیت‌ها">
                    <h4><Info size={17} aria-hidden="true" /> قبل از خرید بدان</h4>
                    <p>{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.conditions}</p>
                  </section>
                </div>
                <div className={styles.dialogFoot}>
                  {states[selectedAddon.id]?.fulfillmentReady !== true && <p className="rounded-xl bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">این خدمت هنوز برای تحویل خودکار آماده نیست. ثبت درخواست، فعال‌شدن سرویس یا مصرف سهمیه را تأیید نمی‌کند.</p>}
                  {states[selectedAddon.id]?.standaloneSaleEnabled !== true && <p className="text-xs font-bold text-slate-500">فروش مستقل این خدمت در حال حاضر بسته است.</p>}
                  <span><LockKeyhole size={16} aria-hidden="true" /> فروش این خدمت هنوز فعال نیست. فقط درخواست بررسی بدون پرداخت ثبت می‌شود.</span>
                  {states[selectedAddon.id]?.enabled !== false ? (
                    <a href={SERVICE_ACTIONS[selectedAddon.id]?.href ?? `/me/services?service=${encodeURIComponent(selectedAddon.id)}`} className={styles.dialogRequest}>{SERVICE_ACTIONS[selectedAddon.id]?.label ?? "ثبت درخواست این خدمت (بدون پرداخت)"} <ArrowLeft size={17} aria-hidden="true" /></a>
                  ) : <button type="button" disabled className={styles.dialogDisabled}>ثبت درخواست این خدمت غیرفعال است</button>}
                </div>
              </div>
            )}
          </dialog>
          <div className={styles.bottomNote}>
            <Clock3 size={21} aria-hidden="true" />
            <div><strong>امکان ثبت درخواست بررسی خدمات فعال است</strong><p>می‌توانی جزئیات هر خدمت را بخوانی و درخواست بررسی ثبت کنی؛ قیمت، سهمیه و سفارش قطعی پس از تأیید و راه‌اندازی فروش اعلام می‌شوند.</p></div>
          </div>
        </section>
      </div>
    </main>
  );
}
