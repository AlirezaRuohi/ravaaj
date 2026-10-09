"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Check, CheckCircle2, FilePlus2, Grid2X2, LoaderCircle, Plus, Search, X } from "lucide-react";
import styles from "./services.module.css";

type ServiceCategory = {
  id: string;
  title: string;
  summary: string;
  image: string;
  tone: string;
};

const SERVICES: ServiceCategory[] = [
  { id: "design", title: "طراحی و برندینگ", summary: "از هویت بصری تا طراحی تجربه کاربری", image: "/images/services/service-design.webp", tone: "pink" },
  { id: "marketing", title: "دیجیتال مارکتینگ و رشد", summary: "سئو، تبلیغات و جذب مشتری", image: "/images/services/service-marketing.webp", tone: "amber" },
  { id: "development", title: "برنامه‌نویسی و توسعه محصول", summary: "طراحی سایت، اپلیکیشن و نرم‌افزار", image: "/images/services/service-development.webp", tone: "lavender" },
  { id: "finance", title: "مالی، مالیاتی و منابع انسانی", summary: "حسابداری، مالیات، بیمه و جذب نیرو", image: "/images/services/service-finance.webp", tone: "mint" },
  { id: "legal", title: "مجوزها، ثبت و مالکیت فکری", summary: "ثبت شرکت و برند، مجوزها و قراردادها", image: "/images/services/service-legal.webp", tone: "lilac" },
  { id: "consulting", title: "مشاوره کسب‌وکار و تجاری‌سازی", summary: "از بررسی ایده تا برنامه رشد کسب‌وکار", image: "/images/services/service-consulting.webp", tone: "ice" },
  { id: "support", title: "عملیات و پشتیبانی کسب‌وکار", summary: "پشتیبانی مشتری و کارهای اجرایی", image: "/images/services/service-support.webp", tone: "lilac" },
  { id: "investment", title: "سرمایه‌گذاری و شتاب‌دهی", summary: "آمادگی جذب سرمایه و توسعه استارتاپ", image: "/images/services/service-investment.webp", tone: "ice" },
  { id: "knowledge", title: "دانش‌بنیان، استانداردها و حمایت‌ها", summary: "مشاوره پرونده‌ها و مسیر استفاده از حمایت‌ها", image: "/images/services/service-knowledge.webp", tone: "amber" },
];

const OTHER_SERVICE = "other";

export default function ServicesClient() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedService, setSelectedService] = useState(OTHER_SERVICE);
  const [submitting, setSubmitting] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function openRequest(serviceId = OTHER_SERVICE) {
    setSelectedService(serviceId);
    setTrackingId(null);
    setError("");
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }

  function closeRequest() {
    if (!submitting) dialogRef.current?.close();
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
            <span className={styles.eyebrow}>خدمات تخصصی برای استارتاپ‌ها و کسب‌وکارها</span>
            <h1 id="services-hero-heading" className={styles.heroTitle}>
              خدمات <span>رواج</span>
            </h1>
            <p className={styles.heroSubtitle}>ساده، تخصصی، قابل پیگیری</p>
            <p className={styles.heroDescription}>
              چه تازه به فکر راه‌اندازی استارتاپت افتاده باشی، چه بخواهی کسب‌وکار فعلی‌ات را رشد بدهی، رواج کنارت است.
              از طراحی سایت و توسعه نرم‌افزار تا سئو، برندینگ و خدمات حقوقی، نیازت را ثبت کن تا بررسی کنیم و برای قدم بعدی با هم هماهنگ شویم.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.primaryButton} href="#services-categories">
                <Search size={19} strokeWidth={2.6} aria-hidden="true" />
                مشاهده خدمات
              </a>
              <button className={styles.outlineButton} type="button" onClick={() => openRequest()}>
                <Plus size={20} strokeWidth={2.6} aria-hidden="true" />
                ثبت درخواست
              </button>
            </div>
            <p className={styles.heroNote}>برای دریافت خدمات، لازم نیست محصولی در رواج ثبت کرده باشی.</p>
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

      <section id="services-categories" className={styles.servicesSection} aria-labelledby="services-categories-heading">
        <div className={styles.sectionHeading}>
          <span className={styles.sectionKicker}>خدمت مورد نیازت را پیدا کن</span>
          <h2 id="services-categories-heading">دسته‌های خدمات رواج</h2>
          <p>برای ساخت، راه‌اندازی یا توسعه استارتاپ و کسب‌وکارت، خدمات مورد نیازت را از میان ۹ حوزه تخصصی انتخاب کن.</p>
        </div>

        <div className={styles.cards}>
          {SERVICES.map((service, index) => (
            <button
              type="button"
              className={`${styles.serviceCard} ${styles[service.tone]}`}
              key={service.id}
              onClick={() => openRequest(service.id)}
              aria-label={`ثبت درخواست برای ${service.title}`}
              style={{ animationDelay: `${Math.min(index, 5) * 65}ms` }}
            >
              <div className={styles.cardArt}>
                <Image
                  src={service.image}
                  alt=""
                  fill
                  sizes="(max-width: 600px) 96px, 112px"
                  className={styles.cardImage}
                />
              </div>
              <div className={styles.cardText}>
                <h3>{service.title}</h3>
                <p>{service.summary}</p>
              </div>
              <span className={styles.cardArrow} aria-hidden="true"><ArrowLeft size={19} strokeWidth={2.5} /></span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.stepsSection} aria-labelledby="services-steps-heading">
        <div className={styles.sectionHeading}>
          <span className={styles.sectionKicker}>مراحل دریافت خدمات</span>
          <h2 id="services-steps-heading">از درخواست تا نتیجه، در سه قدم</h2>
          <p>لازم نیست از قبل تمام جزئیات پروژه را بدانی؛ نیازت را توضیح بده تا برای بررسی و ادامه کار با تو هماهنگ کنیم.</p>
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
          <h2 id="services-help-heading">برای استارتاپ یا کسب‌وکارت دنبال خدمت خاصی هستی؟</h2>
          <p>اگر خدمت مورد نظرت را در دسته‌ها پیدا نکردی، درباره کسب‌وکار، نیاز و هدفت برایمان بنویس.</p>
          <p>درخواستت را بررسی می‌کنیم تا برای انتخاب مسیر مناسب و برآورد خدمات با تو هماهنگ شویم.</p>
          <button type="button" onClick={() => openRequest()} className={styles.bannerButton}>
            درخواست راهنمایی <ArrowLeft size={18} aria-hidden="true" />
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
        onCancel={(event) => { if (submitting) event.preventDefault(); }}
      >
        <div className={styles.dialogContent} dir="rtl">
          <button type="button" className={styles.closeDialog} onClick={closeRequest} aria-label="بستن پنجره">
            <X size={21} aria-hidden="true" />
          </button>
          {trackingId ? (
            <div className={styles.success}>
              <span className={styles.successIcon}><Check size={28} aria-hidden="true" /></span>
              <h2 id="service-request-title">درخواستت ثبت شد</h2>
              <p>پیامت به تیم رواج رسید. کد پیگیری را نگه دار:</p>
              <strong dir="ltr" className={styles.trackingId}>{trackingId}</strong>
              <p>این کد برای پیگیری پیام است؛ هنوز سفارش یا قرارداد خدماتی ایجاد نشده است.</p>
              <button type="button" className={styles.primaryButton} onClick={closeRequest}>متوجه شدم</button>
            </div>
          ) : (
            <>
              <span className={styles.dialogEyebrow}>خدمات رواج</span>
              <h2 id="service-request-title" className={styles.dialogTitle}>چه کاری برات انجام بدهیم؟</h2>
              <p className={styles.dialogDescription}>چند خط درباره نیازت بنویس. برای ثبت درخواست، نیازی به ثبت محصول نداری.</p>
              <form onSubmit={submitRequest} className={styles.requestForm}>
                <label htmlFor="service-category">دسته خدمات</label>
                <select id="service-category" value={selectedService} onChange={(event) => setSelectedService(event.target.value)} required>
                  <option value={OTHER_SERVICE}>مطمئن نیستم؛ راهنمایی می‌خواهم</option>
                  {SERVICES.map((service) => <option key={service.id} value={service.id}>{service.title}</option>)}
                </select>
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
                <p className={styles.formNote}>این فرم برای بررسی اولیه درخواست است. هزینه و شرایط اجرا بعد از بررسی مشخص می‌شود.</p>
              </form>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
