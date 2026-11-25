"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowLeft, Check, CheckCircle2, ChevronDown, ClipboardList, FilePlus2, Grid2X2, LoaderCircle, Plus, Search, X } from "lucide-react";
import styles from "./services.module.css";
import { loadServiceIdentity, submitServiceIntake, type ServiceIdentity } from "@/lib/services/client-intake";
import { ServiceConsultationAttachment } from "@/components/services/ServiceConsultationFields";
import { ServiceConsultationPicker, ServiceRequestPrivacyNote } from "@/components/services/ServiceConsultationPicker";
import { useServiceRequestDialog } from "@/components/services/useServiceRequestDialog";
import ui from "@/components/services/ServiceRequestDialog.module.css";

type ServiceCategory = {
  id: string;
  title: string;
  summary: string;
  image: string;
  tone: string;
};

const SERVICES: ServiceCategory[] = [
  { id: "design", title: "طراحی و برندینگ", summary: "ظاهر برندت یکدست نیست؟ از هویت شروع کن", image: "/images/services/service-design.webp", tone: "pink" },
  { id: "marketing", title: "دیجیتال مارکتینگ و رشد", summary: "از بازدید تا درخواست مشتری، مسیر را بسنج", image: "/images/services/service-marketing.webp", tone: "amber" },
  { id: "development", title: "برنامه‌نویسی و توسعه محصول", summary: "ایده‌ات را به سایت، اپ یا نرم‌افزار تبدیل کن", image: "/images/services/service-development.webp", tone: "lavender" },
  { id: "finance", title: "مالی، مالیاتی و منابع انسانی", summary: "حساب‌ها، تعهدات و امور نیروها را روشن کن", image: "/images/services/service-finance.webp", tone: "mint" },
  { id: "legal", title: "مجوزها، ثبت و مالکیت فکری", summary: "ثبت، مجوز و قرارداد را با بررسی درست پیش ببر", image: "/images/services/service-legal.webp", tone: "lilac" },
  { id: "consulting", title: "مشاوره کسب‌وکار و تجاری‌سازی", summary: "بین گزینه‌ها گیر کرده‌ای؟ با شواهد تصمیم بگیر", image: "/images/services/service-consulting.webp", tone: "ice" },
  { id: "support", title: "عملیات و پشتیبانی کسب‌وکار", summary: "پیگیری‌های عقب‌افتاده را به فرایند تبدیل کن", image: "/images/services/service-support.webp", tone: "lilac" },
  { id: "investment", title: "سرمایه‌گذاری و شتاب‌دهی", summary: "برای ارائه و گفت‌وگوی سرمایه آماده شو", image: "/images/services/service-investment.webp", tone: "ice" },
  { id: "knowledge", title: "دانش‌بنیان، استانداردها و حمایت‌ها", summary: "مدارک و الزامات حمایت‌ها را مشخص کن", image: "/images/services/service-knowledge.webp", tone: "amber" },
];

const OTHER_SERVICE = "other";
const SERVICE_OPTIONS = [
  { id: OTHER_SERVICE, title: "مطمئن نیستم؛ راهنمایی می‌خواهم" },
  ...SERVICES.map(({ id, title }) => ({ id, title })),
];

export default function ServicesClient() {
  const { dialogRef, openDialog, closeDialog } = useServiceRequestDialog();
  const categoryRef = useRef<HTMLDivElement>(null);
  const categoryTriggerRef = useRef<HTMLButtonElement>(null);
  const [selectedService, setSelectedService] = useState(OTHER_SERVICE);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const submissionKey = useRef<string | null>(null);
  const submittingNow = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [identity,setIdentity] = useState<ServiceIdentity|null>(null);
  const [identityError,setIdentityError] = useState("");
  const [productId,setProductId] = useState("");
  const [slotId,setSlotId] = useState("");
  const [attachment,setAttachment] = useState<File|null>(null);
  const [dashboardTracking,setDashboardTracking] = useState(false);
  useEffect(()=>{let alive=true;loadServiceIdentity().then(v=>{if(alive)setIdentity(v)}).catch(e=>{if(alive)setIdentityError(e instanceof Error?e.message:"امکان بررسی حساب نیست.")});return()=>{alive=false}},[]);

  useEffect(() => {
    if (!categoryOpen) return;

    function closeOnOutsideInteraction(event: PointerEvent | FocusEvent) {
      if (event.target instanceof Node && !categoryRef.current?.contains(event.target)) {
        setCategoryOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideInteraction);
    document.addEventListener("focusin", closeOnOutsideInteraction);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideInteraction);
      document.removeEventListener("focusin", closeOnOutsideInteraction);
    };
  }, [categoryOpen]);

  useEffect(() => {
    if (!categoryOpen) return;
    const activeOption = categoryRef.current?.querySelector(
      `#service-category-option-${activeCategoryIndex}`
    );
    activeOption?.scrollIntoView({ block: "nearest" });
  }, [categoryOpen, activeCategoryIndex]);

  function chooseCategory(id: string) {
    setSelectedService(id);
    setCategoryOpen(false);
    categoryTriggerRef.current?.focus();
  }

  function handleCategoryKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Escape" && categoryOpen) {
      event.preventDefault();
      event.stopPropagation();
      setCategoryOpen(false);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      if (!categoryOpen) {
        setActiveCategoryIndex(Math.max(0, SERVICE_OPTIONS.findIndex((option) => option.id === selectedService)));
        setCategoryOpen(true);
        return;
      }
      if (event.key === "Home") setActiveCategoryIndex(0);
      else if (event.key === "End") setActiveCategoryIndex(SERVICE_OPTIONS.length - 1);
      else setActiveCategoryIndex((current) =>
        (current + (event.key === "ArrowDown" ? 1 : -1) + SERVICE_OPTIONS.length) % SERVICE_OPTIONS.length
      );
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (categoryOpen) chooseCategory(SERVICE_OPTIONS[activeCategoryIndex].id);
      else {
        setActiveCategoryIndex(Math.max(0, SERVICE_OPTIONS.findIndex((option) => option.id === selectedService)));
        setCategoryOpen(true);
      }
    }
  }

  function openRequest(serviceId = OTHER_SERVICE) {
    setSelectedService(serviceId);
    setActiveCategoryIndex(Math.max(0, SERVICE_OPTIONS.findIndex((option) => option.id === serviceId)));
    setCategoryOpen(false);
    setTrackingId(null);
    setDashboardTracking(false);
    setError("");
    setSlotId(""); setAttachment(null);
    dialogRef.current?.querySelector("form")?.reset();
    openDialog();
  }

  function closeRequest() {
    if (!submitting) {
      setCategoryOpen(false);
      closeDialog();
    }
  }

  function discoverServices(event: MouseEvent<HTMLAnchorElement>) {
    const section = document.getElementById("services-categories");
    if (!section) return;
    event.preventDefault();
    window.history.replaceState(window.history.state, "", "#services-categories");
    section.focus({ preventScroll: true });
    section.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingNow.current) return;
    const data = new FormData(event.currentTarget);
    const serviceName = SERVICES.find((service) => service.id === selectedService)?.title || "نیاز به راهنمایی";
    const description = String(data.get("description") || "").trim();
    if (!description) {
      setError("کمی درباره کاری که می‌خواهی انجام شود بنویس.");
      return;
    }

    submittingNow.current = true;
    setSubmitting(true);
    setError("");
    try {
      if(!identity)throw new Error(identityError||"لطفاً صبر کن تا حساب بررسی شود.");
      const submitted=await submitServiceIntake({
        idempotencyKey: submissionKey.current ??= crypto.randomUUID(),
        identity,serviceId:selectedService,productId,serviceName,
        description,name:String(data.get("name")||"").trim(),contact:String(data.get("contact")||"").trim(),slotId,attachment,
      });
      submissionKey.current = null;
      setDashboardTracking(submitted.dashboard);
      setTrackingId(submitted.id);
    } catch (cause) {
      setError(cause instanceof Error?cause.message:"ارسال درخواست انجام نشد.");
    } finally {
      submittingNow.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main dir="rtl" className={styles.page}>
      <section className={styles.hero} aria-labelledby="services-hero-heading">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>پروژه‌ات کجا گیر کرده؟</span>
            <h1 id="services-hero-heading" className={styles.heroTitle}>
              خدمات <span>رواج</span>
            </h1>
            <p className={styles.heroSubtitle}>کاری که عقب افتاده را به جریان بینداز</p>
            <p className={styles.heroDescription}>
              ساخت سایت مانده؟ مشتری از سایتت خرید نمی‌کند؟ کارهای مالی و ثبتی وقتت را گرفته؟
              ببین رواج در چه بخش‌هایی می‌تواند کمک کند و درخواست همان کار را ثبت کن.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.primaryButton} href="#services-categories" onClick={discoverServices}>
                <Search size={19} strokeWidth={2.6} aria-hidden="true" />
                مشاهده خدمات
              </a>
              <button className={styles.outlineButton} type="button" onClick={() => openRequest()}>
                <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
                ثبت درخواست
              </button>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <Image
              src="/images/services/services-hero.webp"
              alt="نماد سه‌بعدی خدمات رواج با کیف کار روی سکوی بنفش و طلایی"
              fill
              priority
              sizes="(max-width: 767px) 88vw, (max-width: 1100px) 48vw, 590px"
              className={styles.heroImage}
            />
          </div>
        </div>
      </section>

      <section id="services-categories" tabIndex={-1} className={styles.servicesSection} aria-labelledby="services-categories-heading">
        <div className={styles.sectionHeading}>
          <h2 id="services-categories-heading">کدام کار هنوز روی زمین مانده؟</h2>
          <p>از طراحی و توسعه تا بازاریابی، امور مالی و حقوقی؛ از همان کاری شروع کن که الان نیاز داری.</p>
        </div>

        <div className={styles.cards}>
          {SERVICES.map((service, index) => {
            const content = (
              <>
                <div className={styles.cardArt}>
                  <Image src={service.image} alt="" fill sizes="(max-width: 600px) 96px, 112px" className={styles.cardImage} />
                </div>
                <div className={styles.cardText}>
                  <h3>{service.title}</h3>
                  <p>{service.summary}</p>
                </div>
                <span className={styles.cardArrow} aria-hidden="true"><ArrowLeft size={19} strokeWidth={2.5} /></span>
              </>
            );
            const className = `${styles.serviceCard} ${styles[service.tone]}`;
            const style = { animationDelay: `${Math.min(index, 5) * 65}ms` };
            return (
              <Link
                key={service.id}
                href={`/services/${service.id}`}
                className={className}
                style={style}
                aria-label={`مشاهده جزئیات ${service.title}`}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </section>

      <section className={styles.stepsSection} aria-labelledby="services-steps-heading">
        <div className={styles.sectionHeading}>
          <h2 id="services-steps-heading">از ایده تا درخواست، فقط سه قدم</h2>
        </div>
        <div className={styles.steps}>
          <div className={styles.step}>
            <span className={styles.stepIcon}><Grid2X2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>خدمتت را پیدا کن</strong><p>سایت، طراحی، بازاریابی یا هر کاری که مانده را انتخاب کن.</p></div>
            <span className={styles.stepNumber}>۱</span>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><FilePlus2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>نیازت را بنویس</strong><p>بگو چه مشکلی داری یا قرار است چه کاری انجام شود.</p></div>
            <span className={styles.stepNumber}>۲</span>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><CheckCircle2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>قدم بعد را مشخص کنیم</strong><p>درخواست بررسی می‌شود و برای محدوده کار و برآورد با تو هماهنگ می‌کنیم.</p></div>
            <span className={styles.stepNumber}>۳</span>
          </div>
        </div>
      </section>

      <section className={styles.bottomBanner} aria-labelledby="services-help-heading">
        <div className={styles.bannerText}>
          <h2 id="services-help-heading">نمی‌دانی کدام تخصص را لازم داری؟</h2>
          <p>فقط کاری را که می‌خواهی انجام شود تعریف کن. از همین‌جا درخواستت را بررسی می‌کنیم.</p>
          <button type="button" onClick={() => openRequest()} className={styles.bannerButton}>
            نیازم را توضیح می‌دهم <ArrowLeft size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.bannerVisual}>
          <Image src="/images/services/services-consultation.webp" alt="" fill sizes="220px" className={styles.bannerImage} />
        </div>
      </section>

      <dialog ref={dialogRef} className={[styles.dialog, ui.modal].join(" ")}
        aria-labelledby="service-request-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeRequest(); }}
        onCancel={(event) => { event.preventDefault(); if (submitting) return; if (categoryOpen) { setCategoryOpen(false); return; } closeRequest(); }}>
        <div className={ui.frame} dir="rtl">
          <header className={ui.header}>
            <div className={ui.titleGroup}>
              <span className={ui.titleIcon} aria-hidden="true"><ClipboardList size={23} /></span>
              <h2 className={ui.title} id="service-request-title">ثبت درخواست خدمات</h2>
            </div>
            <button type="button" className={ui.close} onClick={closeRequest} disabled={submitting} aria-label="بستن فرم">
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {trackingId ? (
            <div className={ui.success} role="status">
              <CheckCircle2 className={ui.successIcon} size={65} aria-hidden="true" />
              <h3>درخواستت ثبت شد</h3>
              <p>درخواستت به دست ما رسید. کد پیگیری:</p>
              <strong className={ui.track}>{trackingId}</strong>
              <p>بعد از بررسی درخواست برای هماهنگی با تو تماس می‌گیریم.</p>
              {dashboardTracking && <Link href="/me/services" className={ui.successAction}>پیگیری در خدمات من</Link>}
              <button type="button" className={ui.successAction} onClick={closeRequest}>بستن</button>
            </div>
          ) : (
            <form onSubmit={submitRequest} className={ui.form}>
              <div className={ui.columns}>
                <div className={ui.details}>
                <div className={[styles.categoryField, ui.field].join(" ")} ref={categoryRef}>
                  <label id="service-category-label" htmlFor="service-category">چه خدمتی نیاز دارید؟ <em className={ui.required}>*</em></label>
                  <button
                    id="service-category"
                    ref={categoryTriggerRef}
                    type="button"
                    className={[styles.categoryTrigger, ui.categoryButton, categoryOpen ? styles.categoryTriggerOpen : ""].join(" ")}
                    role="combobox"
                    aria-labelledby="service-category-label service-category-value"
                    aria-haspopup="listbox"
                    aria-controls="service-category-options"
                    aria-expanded={categoryOpen}
                    aria-activedescendant={categoryOpen ? `service-category-option-${activeCategoryIndex}` : undefined}
                    onClick={() => {
                      setActiveCategoryIndex(Math.max(0, SERVICE_OPTIONS.findIndex((option) => option.id === selectedService)));
                      setCategoryOpen((open) => !open);
                    }}
                    onKeyDown={handleCategoryKeyboard}
                  >
                    <span id="service-category-value" className={styles.categoryValue}>
                      {SERVICE_OPTIONS.find((option) => option.id === selectedService)?.title}
                    </span>
                    <ChevronDown className={styles.categoryChevron} size={20} aria-hidden="true" />
                  </button>
                  {categoryOpen && (
                    <div id="service-category-options" className={styles.categoryMenu} role="listbox" aria-labelledby="service-category-label">
                      {SERVICE_OPTIONS.map((option, index) => (
                        <button
                          type="button"
                          role="option"
                          id={`service-category-option-${index}`}
                          aria-selected={selectedService === option.id}
                          key={option.id}
                          tabIndex={-1}
                          className={`${styles.categoryOption} ${selectedService === option.id ? styles.categoryOptionSelected : ""} ${activeCategoryIndex === index ? styles.categoryOptionActive : ""}`}
                          onPointerEnter={() => setActiveCategoryIndex(index)}
                          onClick={() => chooseCategory(option.id)}
                        >
                          <span>{option.title}</span>
                          {selectedService === option.id && <Check size={17} aria-hidden="true" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                  {identity?.mode === "member" && (
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="landing-linked-product">محصول مرتبط (اختیاری)</label>
                      <select id="landing-linked-product" className={ui.fieldInput} value={productId}
                        onChange={(event) => setProductId(event.target.value)}>
                        <option value="">پروژه مستقل، بدون محصول</option>
                        {identity.products.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
                      </select>
                    </div>
                  )}
                  <div className={ui.contactGrid}>
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="service-name">نام و نام خانوادگی <em className={ui.required}>*</em></label>
                      <input className={ui.fieldInput} id="service-name" name="name" autoComplete="name"
                        placeholder="نام و نام خانوادگی خودت" maxLength={120} required />
                    </div>
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="service-contact">شماره تماس یا ایمیل <em className={ui.required}>*</em></label>
                      <input className={ui.fieldInput} id="service-contact" name="contact" autoComplete="email"
                        placeholder="شماره تماس یا ایمیل" maxLength={160} required />
                    </div>
                  </div>
                  <div className={ui.field}>
                    <label className={ui.fieldLabel} htmlFor="service-description">درباره پروژه یا نیازت بنویس <em className={ui.required}>*</em></label>
                    <textarea className={[ui.fieldInput, ui.textarea].join(" ")} id="service-description" name="description"
                      rows={4} placeholder="دنبال چه نتیجه‌ای هستی؟ الان در چه مرحله‌ای هستی و چه کمکی لازم داری؟"
                      minLength={5} maxLength={3500} required />
                  </div>
                  <ServiceConsultationPicker slotId={slotId} onSlotIdChange={setSlotId} disabled={submitting} />
                  <ServiceConsultationAttachment attachment={attachment} onAttachmentChange={setAttachment} disabled={submitting} />
                  <div className={ui.errors}>
                    {identityError ? <p className={ui.error} role="alert">{identityError}</p> : null}
                    {error ? <p className={ui.error} role="alert">{error}</p> : null}
                  </div>

                </div>

              </div>
              <div className={ui.formFooter}>
                <ServiceRequestPrivacyNote />
                <button type="submit" className={ui.submit} disabled={submitting || !identity}>
                  {submitting ? "در حال ثبت..." : "ثبت درخواست"}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </main>
  );
}
