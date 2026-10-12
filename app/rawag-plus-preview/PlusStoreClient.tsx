"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Check, CircleHelp, Clock3, Crown, Info,
  LayoutGrid, LockKeyhole, Search, ShieldCheck, Compass, BadgeCheck, X
} from "lucide-react";
import { PLUS_V2_PLANS, type PaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import {
  PLUS_ADDONS, PLUS_ADDON_CATEGORIES,
  PLUS_STORE_IMAGE_BASE, type AddonCategory, type PlusAddon
} from "@/lib/revenue/plus-v2-addons";
import { PLUS_ADDON_EXPLANATIONS } from "@/lib/revenue/plus-v2-addon-explanations";
import styles from "./plus-store.module.css";

type PeriodOption = { months: 1 | 3 | 6 | 12; label: string };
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
    label: "برای کشف محصول",
    subtitle: "با خیال راحت‌تر انتخاب کن",
    image: "plans/plan-discover-icon.webp",
    fallback: "/images/ravaj-promo-cards/need-lightbulb.webp",
    short: "برای کسانی که می‌خواهند محصولات خوب را زودتر پیدا کنند.",
    bullets: [
      "گفت‌وگوی پیش از لانچ در محصولات فعال",
      "پیشنهادهای ویژه و اختصاصی همکاران",
      "۱ درخواست راهنمای انتخاب در ماه",
      "اعلان شخصی متناسب با علاقه و بودجه",
      "حذف تبلیغات و پشتیبانی اولویت‌دار",
      "۱ فضای کاری با ۱ عضو",
      "۳۰ مگابایت رسانه برای هر محتوا",
      "۵۰۰ مگابایت فضای رسانه مشترک",
    ],
  },
  {
    key: "growth",
    label: "برای سازندگان",
    subtitle: "محصولت را جدی‌تر معرفی کن",
    image: "plans/plan-growth-icon.webp",
    fallback: "/images/ravaj-promo-cards/purple-bag.webp",
    short: "برای سازندگان و تیم‌هایی که به ابزار رشد و مدیریت نیاز دارند.",
    popular: true,
    bullets: [
      "۱ فضای کاری با ۳ عضو، شامل مالک",
      "۶۰ مگابایت رسانه برای هر محتوا",
      "۱ گیگابایت فضای رسانه مشترک",
      "۴ واکنش انتخابی و فرم بازخورد",
      "مدیریت پیشرفته گفت‌وگوها",
      "آمار پیشرفته، خروجی گزارش و طرح ویژه",
      "۱ بوست هفت‌روزه در ماه",
      "۱ معرفی لینکدین در ماه",
      "۱ مقاله پس از ۳ ماه عضویت پیوسته",
      "۲ کمپین در ماه تا مجموع ۵۰۰ ارسال",
      "۲۰ دقیقه جلسه مشاوره در ماه",
      "حذف تبلیغات و پشتیبانی اولویت‌دار",
    ],
  },
  {
    key: "peak",
    label: "برای تیم‌های جدی‌تر",
    subtitle: "همه فرصت‌ها در یک پلن",
    image: "plans/plan-peak-icon.webp",
    fallback: "/images/ravaj-promo-cards/early-gifts.webp",
    short: "ترکیبی از امکانات کشف و رشد با ظرفیت بالاتر.",
    bullets: [
      "تمام مزایای شخصی پلن کشف",
      "تمام ابزارهای فضای کاری پلن رشد",
      "۱ فضای کاری با ۵ عضو، شامل مالک",
      "۹۰ مگابایت رسانه برای هر محتوا",
      "۲ گیگابایت فضای رسانه مشترک",
      "۳ بوست هفت‌روزه در ماه",
      "۲ معرفی لینکدین در ماه",
      "۱ مقاله در هر ماه",
      "۶ کمپین در ماه تا مجموع ۲۰۰۰ ارسال",
      "۴۵ دقیقه جلسه مشاوره در ماه",
      "گزارش عملکرد هفتگی",
      "حذف تبلیغات و پشتیبانی اولویت‌دار",
    ],
  },
];

function numericFa(n: number) { return n.toLocaleString("fa-IR"); }

function AddonCard({ addon, onOpen }: { addon: PlusAddon; onOpen: (addon: PlusAddon) => void }) {
  return (
    <article className={styles.addonCard} aria-label={addon.title}>
      <button
        type="button"
        className={styles.addonHitArea}
        onClick={() => onOpen(addon)}
        aria-label={`مشاهده جزئیات ${addon.title}`}
      >
        <span className={styles.addonTop}>
          <span className={styles.addonArtwork}>
            <Image src={`${PLUS_STORE_IMAGE_BASE}/addons/${addon.image}`} alt="" width={120} height={120} sizes="(max-width: 560px) 64px, 82px" loading="lazy" />
          </span>
          <span className={styles.addonCopy}>
            <strong>{addon.title}</strong>
            <span>{addon.description}</span>
          </span>
        </span>
        <span className={styles.addonBottom}>
          <span className={styles.unit}>{addon.unit}</span>
          <span className={styles.detailsButton}>جزئیات <ArrowLeft size={16} aria-hidden="true" /></span>
        </span>
      </button>
    </article>
  );
}

export default function PlusStoreClient() {
  const [periodMonths, setPeriodMonths] = useState<PeriodOption["months"]>(3);
  const [category, setCategory] = useState<"all" | AddonCategory>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedAddon, setSelectedAddon] = useState<PlusAddon | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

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
      (category === "all" || category === addon.category) &&
      (!normalized || [addon.title, addon.description, addon.details, addon.unit]
        .some((value) => value.toLocaleLowerCase("fa-IR").replace(/ي/g, "ی").replace(/ك/g, "ک").includes(normalized)))
    );
  }, [category, query]);

  return (
    <main dir="rtl" lang="fa" className={styles.page}>
      <div className={styles.heroShell}>
        <section className={styles.hero} aria-labelledby="rawag-plus-title">
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}><Compass size={17} aria-hidden="true" /> امکانات بیشتر، با انتخاب خودت</span>
            <h1 id="rawag-plus-title">رواج پلاس؛ یک قدم جلوتر <span>برای کشف و رشد</span></h1>
            <p>چه دنبال یک محصول خوب باشی، چه بخواهی محصول خودت را بهتر معرفی کنی، پلن و خدمات مناسب کارت را انتخاب کن.</p>
            <div className={styles.heroActions}>
              <a className={styles.heroPrimary} href="#plus-plans">دیدن پلن‌ها <ArrowLeft size={18} aria-hidden="true" /></a>
              <a className={styles.heroSecondary} href="#plus-addons">خدمات جانبی <ArrowLeft size={16} aria-hidden="true" /></a>
            </div>
            <span className={styles.previewNote}><Info size={15} aria-hidden="true" /> پیش‌نمایش طراحی؛ امکان خرید فعلاً فعال نیست.</span>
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
            <span className={styles.kicker}>انتخاب اشتراک</span>
            <h2 id="plans-title">پلنی که برای تو ساخته شده</h2>
            <p>امکانات هر پلن را کامل ببین و دوره موردنظرت را انتخاب کن.</p>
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
                    <strong>قیمت در دست نهایی‌سازی</strong>
                  </div>
                  <button type="button" className={styles.planDisabled} disabled aria-disabled="true">
                    فعال‌سازی به‌زودی
                    <LockKeyhole size={16} aria-hidden="true" />
                  </button>
                  <div className={styles.featuresTitle}>همه امکانات این پلن</div>
                  <ul className={styles.features}>
                    {tier.bullets.map((feature) => (
                      <li key={feature}><Check size={16} aria-hidden="true" /><span>{feature}</span></li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
          <p className={styles.scopeTip}><ShieldCheck size={17} aria-hidden="true" /> مزایای کشف مخصوص حساب شخصی است؛ مزایای رشد برای فضای کاری فعال می‌شود. پلن اوج هر دو را دارد.</p>
        </section>

        <section id="plus-addons" className={styles.addonsSection} aria-labelledby="addons-title">
          <div className={styles.sectionTitle}>
            <span className={styles.kicker}>فروشگاه خدمات رواج</span>
            <h2 id="addons-title">خدمات و افزونه‌ها</h2>
            <p>لازم نیست برای یک امکان خاص، تمام پلن را بخری؛ خدمات را جداگانه هم می‌توانی انتخاب کنی.</p>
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
              <div id="rawag-plus-addon-search-panel" className={styles.searchBox} hidden={!searchOpen}>
                  <label htmlFor="rawag-plus-addon-search" className={styles.visuallyHidden}>جست‌وجو میان خدمات جانبی</label>
                  <input
                    id="rawag-plus-addon-search"
                    ref={searchInput}
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    type="search"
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
            </div>
          </div>
          <div className={styles.count} aria-live="polite">
            <LayoutGrid size={15} aria-hidden="true" />
            {numericFa(filteredAddons.length)} خدمت {query ? "مطابق جست‌وجوی تو" : "در این دسته"}
          </div>
          {filteredAddons.length > 0 ? (
            <div className={styles.addonGrid}>
              {filteredAddons.map((addon) => (
                <AddonCard key={addon.id} addon={addon} onOpen={setSelectedAddon} />
              ))}
            </div>
          ) : (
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
            onClose={() => setSelectedAddon(null)}
            onClick={(event) => {
              if (event.target === event.currentTarget) setSelectedAddon(null);
            }}
            aria-labelledby="plus-addon-dialog-title"
            aria-describedby="plus-addon-dialog-description"
          >
            {selectedAddon && (
              <div className={styles.dialogContent}>
                <div className={styles.dialogTopBar}>
                  <span className={styles.dialogEyebrow}>جزئیات خدمات رواج پلاس</span>
                  <button type="button" className={styles.dialogClose} onClick={() => setSelectedAddon(null)} aria-label="بستن جزئیات">
                    <X size={21} aria-hidden="true" />
                  </button>
                </div>
                <div className={styles.dialogHero}>
                  <div className={styles.dialogArtwork}>
                    <Image src={`${PLUS_STORE_IMAGE_BASE}/addons/${selectedAddon.image}`} alt="" width={156} height={156} sizes="(max-width: 640px) 105px, 150px" />
                  </div>
                  <div>
                    <h3 id="plus-addon-dialog-title">{selectedAddon.title}</h3>
                    <p>{selectedAddon.description}</p>
                    <span className={styles.dialogUnit}>{selectedAddon.unit}</span>
                  </div>
                </div>
                <div className={styles.dialogDescription}>
                  <strong>این خدمت چه کاری انجام می‌دهد؟</strong>
                  <p id="plus-addon-dialog-description">{selectedAddon.details}</p>
                </div>
                <div className={styles.dialogExplanation}>
                  <section className={styles.dialogDetailPanel} aria-label="مناسب چه کسانی است">
                    <h4>برای چه کسانی مناسب است؟</h4>
                    <p>{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.audience}</p>
                  </section>
                  <section className={styles.dialogDetailPanel} aria-label="امکانات و مزایا">
                    <h4>چه امکاناتی شامل می‌شود؟</h4>
                    <ul className={styles.dialogBenefits}>
                      {PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.benefits.map((benefit) => (
                        <li key={benefit}><Check size={16} aria-hidden="true" /><span>{benefit}</span></li>
                      ))}
                    </ul>
                  </section>
                  <section className={styles.dialogDetailPanel} aria-label="نحوه دریافت و استفاده">
                    <h4>چطور می‌توانی از آن استفاده کنی؟</h4>
                    <p>{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.steps}</p>
                  </section>
                  <section className={styles.dialogConditions} aria-label="شرایط و محدودیت‌ها">
                    <h4><Info size={17} aria-hidden="true" /> شرایط مهم</h4>
                    <p>{PLUS_ADDON_EXPLANATIONS[selectedAddon.id]?.conditions}</p>
                  </section>
                </div>
                <div className={styles.dialogFoot}>
                  <span><LockKeyhole size={16} aria-hidden="true" /> فروش این خدمت هنوز فعال نیست.</span>
                  <button type="button" disabled className={styles.dialogDisabled}>ثبت سفارش به‌زودی</button>
                </div>
              </div>
            )}
          </dialog>
          <div className={styles.bottomNote}>
            <Clock3 size={21} aria-hidden="true" />
            <div><strong>فروش خدمات به‌زودی فعال می‌شود</strong><p>قیمت‌ها، ظرفیت‌ها و شرایط خرید پس از تکمیل فنی و تأیید نهایی نمایش داده خواهند شد.</p></div>
          </div>
        </section>
      </div>
    </main>
  );
}
