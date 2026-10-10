"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowLeft, Check, CheckCircle2, ChevronDown, FilePlus2, Grid2X2, LoaderCircle, Plus, Search, X } from "lucide-react";
import styles from "./services.module.css";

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  const categoryTriggerRef = useRef<HTMLButtonElement>(null);
  const [selectedService, setSelectedService] = useState(OTHER_SERVICE);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [error, setError] = useState("");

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
    setError("");
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }

  function closeRequest() {
    if (!submitting) {
      setCategoryOpen(false);
      dialogRef.current?.close();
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
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const serviceName = SERVICES.find((service) => service.id === selectedService)?.title || "نیاز به راهنمایی";
    const description = String(data.get("description") || "").trim();
    if (!description) {
      setError("کمی درباره کاری که می‌خواهی انجام شود بنویس.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: String(data.get("name") || "").trim(),
          contact: String(data.get("contact") || "").trim(),
          subject: "درخواست خدمات رواج",
          message: `دسته خدمات: ${serviceName}\n\nشرح درخواست:\n${description}`,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { message?: string; trackingId?: string };
      if (!response.ok || !body.trackingId) {
        setError(body.message || "درخواست ارسال نشد. لطفاً دوباره تلاش کن.");
        return;
      }
      setTrackingId(body.trackingId);
    } catch {
      setError("ارسال درخواست انجام نشد. اتصال اینترنت را بررسی کن.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main dir="rtl" className={styles.page}>
      <section className={styles.hero} aria-labelledby="services-hero-heading">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>ایده داری یا بخشی از کسب‌وکارت گیر کرده؟</span>
            <h1 id="services-hero-heading" className={styles.heroTitle}>
              خدمات <span>رواج</span>
            </h1>
            <p className={styles.heroSubtitle}>برای پروژه‌ات یک قدم روشن پیدا کن</p>
            <p className={styles.heroDescription}>
              سایت هنوز آماده نیست؟ بازدیدها به درخواست تبدیل نمی‌شوند؟ یا ثبت، مالیات و اجرای کارها عقب افتاده؟
              از میان ۹ حوزه، نزدیک‌ترین خدمت به مسئله‌ات را پیدا کن؛ پروژه را توضیح بده تا درباره مسیر انجامش هماهنگ کنیم.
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
          <h2 id="services-categories-heading">کدام بخش پروژه‌ات به کمک نیاز دارد؟</h2>
          <p>یکی از ۹ حوزه را انتخاب کن، خدماتش را ببین و همان‌جا برای پروژه‌ات درخواست ثبت کن.</p>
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
          <h2 id="services-steps-heading">لازم نیست همه جزئیات پروژه را از قبل بدانی</h2>
        </div>
        <div className={styles.steps}>
          <div className={styles.step}>
            <span className={styles.stepIcon}><Grid2X2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>انتخاب خدمت</strong><p>از میان خدمات تخصصی، گزینه مناسب کسب‌وکارت را پیدا کن.</p></div>
            <span className={styles.stepNumber}>۱</span>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><FilePlus2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>ثبت درخواست</strong><p>درباره پروژه، هدفت و نتیجه‌ای که می‌خواهی چند خط بنویس.</p></div>
            <span className={styles.stepNumber}>۲</span>
          </div>
          <div className={styles.step}>
            <span className={styles.stepIcon}><CheckCircle2 size={29} aria-hidden="true" /></span>
            <div className={styles.stepText}><strong>بررسی و هماهنگی</strong><p>تیم رواج نیازت را بررسی می‌کند و درباره مراحل و برآورد هزینه با تو تماس می‌گیرد.</p></div>
            <span className={styles.stepNumber}>۳</span>
          </div>
        </div>
      </section>

      <section className={styles.bottomBanner} aria-labelledby="services-help-heading">
        <div className={styles.bannerText}>
          <h2 id="services-help-heading">نمی‌دانی کدام خدمت برای پروژه‌ات مناسب است؟</h2>
          <p>لازم نیست اسم تخصصی خدمت را بدانی. مشکل یا نتیجه‌ای که می‌خواهی را توضیح بده تا درخواستت بررسی شود.</p>
          <button type="button" onClick={() => openRequest()} className={styles.bannerButton}>
            نیازم را توضیح می‌دهم <ArrowLeft size={18} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.bannerVisual}>
          <Image src="/images/services/services-consultation.webp" alt="" fill sizes="220px" className={styles.bannerImage} />
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="service-request-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeRequest(); }}
        onCancel={(event) => {
          if (submitting || categoryOpen) {
            event.preventDefault();
            if (categoryOpen) setCategoryOpen(false);
          }
        }}
      >
        <div className={styles.dialogContent} dir="rtl">
          <button type="button" className={styles.closeDialog} onClick={closeRequest} aria-label="بستن پنجره">
            <X size={21} aria-hidden="true" />
          </button>
          {trackingId ? (
            <div className={styles.success}>
              <span className={styles.successIcon}><Check size={28} aria-hidden="true" /></span>
              <h2 id="service-request-title">درخواستت ثبت شد</h2>
              <p>درخواستت به دست ما رسید. کد پیگیری:</p>
              <strong dir="ltr" className={styles.trackingId}>{trackingId}</strong>
              <p>بعد از بررسی درخواست، برای هماهنگی با تو در تماس خواهیم بود.</p>
              <button type="button" className={styles.primaryButton} onClick={closeRequest}>متوجه شدم</button>
            </div>
          ) : (
            <>
              <h2 id="service-request-title" className={styles.dialogTitle}>چه کاری برات انجام بدهیم؟</h2>
              <form onSubmit={submitRequest} className={styles.requestForm}>
                <div className={styles.categoryField} ref={categoryRef}>
                  <label id="service-category-label" htmlFor="service-category">دسته خدمات</label>
                  <button
                    id="service-category"
                    ref={categoryTriggerRef}
                    type="button"
                    className={`${styles.categoryTrigger} ${categoryOpen ? styles.categoryTriggerOpen : ""}`}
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
                <label htmlFor="service-name">نام شما</label>
                <input id="service-name" name="name" autoComplete="name" placeholder="نام و نام خانوادگی" maxLength={120} required />
                <label htmlFor="service-contact">راه ارتباطی</label>
                <input id="service-contact" name="contact" autoComplete="email" placeholder="شماره تماس یا ایمیل" maxLength={160} required />
                <label htmlFor="service-description">شرح درخواست</label>
                <textarea id="service-description" name="description" rows={4} placeholder="چه خدمتی نیاز داری و چه نتیجه‌ای می‌خواهی؟" maxLength={3500} required />
                {error ? <p className={styles.formError} role="alert">{error}</p> : null}
                <button type="submit" className={styles.submitButton} disabled={submitting}>
                  {submitting ? <LoaderCircle className={styles.spinner} size={20} aria-hidden="true" /> : <ArrowLeft size={19} aria-hidden="true" />}
                  {submitting ? "در حال ارسال..." : "ارسال درخواست"}
                </button>
                <p className={styles.formNote}>هزینه و زمان انجام خدمات پس از بررسی درخواست اعلام می‌شود.</p>
              </form>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
