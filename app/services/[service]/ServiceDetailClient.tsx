"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { loadServiceIdentity, submitServiceIntake, type ServiceIdentity } from "@/lib/services/client-intake";
import { ServiceConsultationAttachment } from "@/components/services/ServiceConsultationFields";
import { ServiceConsultationPicker, ServiceRequestPrivacyNote } from "@/components/services/ServiceConsultationPicker";
import { useServiceRequestDialog } from "@/components/services/useServiceRequestDialog";
import ui from "@/components/services/ServiceRequestDialog.module.css";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft, ArrowUpLeft, BadgeCheck, BookOpen, ChevronDown, ChevronLeft, CheckCircle2,
  Layers, LayoutTemplate, LoaderCircle, MousePointer2, Package, Palette, RefreshCcw,
  Rocket, Target, X, BriefcaseBusiness, Code2, TrendingUp, Scale, Wallet,
  Compass, Headphones, GraduationCap, ChartNoAxesCombined, Globe2, Smartphone,
  Blocks, Plug, Gauge, PenTool, PanelTop, Search, FileText, Megaphone, Share2,
  Mail, Building2, ClipboardCheck, Files, ShieldCheck, Calculator, Receipt,
  Landmark, Users, Network, Tag, Route, Handshake, Ticket, Workflow,
  Settings2, Presentation, MessagesSquare, FileCheck2,
} from "lucide-react";
import type { ServiceDetail } from "./service-data";
import ServiceSubcategoryPicker from "@/components/services/ServiceSubcategoryPicker";
import styles from "./details.module.css";

const iconMap = {
  palette: Palette, pen: PenTool, layout: LayoutTemplate, mouse: MousePointer2,
  package: Package, book: BookOpen, panel: PanelTop, refresh: RefreshCcw,
  search: Search, file: FileText, megaphone: Megaphone, share: Share2,
  mail: Mail, chart: ChartNoAxesCombined, trending: TrendingUp,
  building: Building2, badge: BadgeCheck, clipboard: ClipboardCheck,
  files: Files, shield: ShieldCheck, scale: Scale, calculator: Calculator,
  receipt: Receipt, wallet: Wallet, landmark: Landmark, users: Users,
  briefcase: BriefcaseBusiness, target: Target, network: Network, tag: Tag,
  route: Route, handshake: Handshake, headphones: Headphones, ticket: Ticket,
  workflow: Workflow, settings: Settings2, presentation: Presentation,
  messages: MessagesSquare, check: FileCheck2, globe: Globe2,
  smartphone: Smartphone, rocket: Rocket, blocks: Blocks, plug: Plug,
  gauge: Gauge, layers: Layers,
} as const;

const heroIcons = {
  development: Code2, design: Palette, marketing: TrendingUp, legal: Scale,
  finance: Wallet, consulting: Compass, support: Headphones,
  investment: ChartNoAxesCombined, knowledge: GraduationCap,
} as const;

export default function ServiceDetailClient({ service }: { service: ServiceDetail }) {
  const HeroIcon = heroIcons[service.id as keyof typeof heroIcons] || BriefcaseBusiness;
  const isDevelopment = service.id === "development";
  const { dialogRef, openDialog, closeDialog } = useServiceRequestDialog();
  const [subcategory, setSubcategory] = useState("");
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
  useEffect(()=>{let alive=true;loadServiceIdentity().then(result=>{if(!alive)return;setIdentity(result);const slug=new URLSearchParams(window.location.search).get("product");const p=result.products.find(p=>p.slug===slug);if(p)setProductId(p.id);}).catch(e=>{if(alive)setIdentityError(e instanceof Error?e.message:"امکان بررسی حساب نیست.");});return()=>{alive=false}},[]);

  const theme = {
    "--accent": service.accent,
    "--soft": service.soft,
    "--edge": service.edge,
    "--halo": service.halo,
  } as CSSProperties;

  function openRequest(selected = "") {
    setSubcategory(selected);
    setTrackingId(null);
    setDashboardTracking(false);
    setError("");
    setSlotId(""); setAttachment(null);
    dialogRef.current?.querySelector("form")?.reset();
    openDialog();
  }
  function closeRequest() {
    if (!submitting) closeDialog();
  }
  function exploreServices() {
    const section = document.getElementById("service-options");
    if (!section) return;
    window.history.replaceState(window.history.state, "", "#service-options");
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
    const description = String(data.get("description") || "").trim();
    if (!description) {
      setError("لطفاً درباره نیازت چند خط بنویس.");
      return;
    }
    const selected = service.offers.some((item) => item.title === subcategory) || subcategory === "سایر" ? subcategory : "";
    submittingNow.current = true;
    setSubmitting(true);
    setError("");
    try {
      if(!identity)throw new Error(identityError||"لطفاً صبر کن تا اطلاعات حساب بررسی شود.");
      const submitted=await submitServiceIntake({
        idempotencyKey: submissionKey.current ??= crypto.randomUUID(),
        identity,serviceId:service.id,subcategory:selected,productId,
        name:String(data.get("name")||"").trim(),contact:String(data.get("contact")||"").trim(),
        description,serviceName:service.title,slotId,attachment,
      });
      submissionKey.current = null;
      setDashboardTracking(submitted.dashboard);
      setTrackingId(submitted.id);
    } catch (cause) {
      setError(cause instanceof Error?cause.message:"اتصال برقرار نشد. لطفاً دوباره تلاش کن.");
    } finally {
      submittingNow.current = false;
      setSubmitting(false);
    }
  }

  return (
    <main dir="rtl" className={`${styles.page} ${isDevelopment ? styles.developmentPage : ""}`} style={theme}>
      <div className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="مسیر صفحه">
          <Link href="/">رواج</Link><ChevronLeft size={14} aria-hidden="true" />
          <Link href="/services">خدمات</Link><ChevronLeft size={14} aria-hidden="true" />
          <span aria-current="page">{service.title}</span>
        </nav>

        <section className={styles.hero} aria-labelledby="detail-hero-title">
          <div className={styles.heroText}>
            <span className={styles.eyebrow}><HeroIcon size={15} aria-hidden="true" /> {service.eyebrow}</span>
            <h1 id="detail-hero-title">{service.headline} <em>{service.highlight}</em></h1>
            <p className={styles.heroLead}>{service.lead}</p>
            <p className={styles.heroIntro}>{service.intro}</p>
            <div className={styles.heroActions}>
              <button type="button" className={styles.primaryButton} onClick={() => openRequest()}>
                ثبت درخواست <ArrowLeft size={18} aria-hidden="true" />
              </button>
              <a className={styles.secondaryButton} href="#service-options" onClick={(event) => { event.preventDefault(); exploreServices(); }}>
                آشنایی با خدمات <ChevronDown size={19} aria-hidden="true" />
              </a>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <span className={styles.ringOuter} aria-hidden="true" />
            <span className={styles.ringInner} aria-hidden="true" />
            <div className={styles.heroImage}>
              <Image src={service.image} alt={`تصویر نمادین ${service.title} در رواج`} fill priority sizes="(max-width: 700px) 80vw, (max-width: 1100px) 40vw, 500px" className={styles.heroArtwork} />
            </div>
            <span className={styles.visualLabel}>{service.eyebrow}</span>
          </div>
        </section>

        <section id="service-options" tabIndex={-1} className={styles.offersSection} aria-labelledby="options-heading">
          <div className={styles.sectionTitle}>
            <h2 id="options-heading">خدمات <em>{service.title}</em></h2>
          </div>
          <div className={styles.offerGrid}>
            {service.offers.map((offer, index) => {
              const Icon = iconMap[offer.icon as keyof typeof iconMap] || Layers;
              return (
                <button key={offer.title} type="button" className={`${styles.offerCard} ${styles[`span${service.layout[index]}`] || ""}`} onClick={() => openRequest(offer.title)} aria-label={`ثبت درخواست ${offer.title}`}>
                  <span className={styles.cardHead}>
                    <span className={styles.iconBubble}><Icon size={24} aria-hidden="true" /></span>
                    <span className={styles.cardIndex}>{String(index + 1).padStart(2, "0")}</span>
                  </span>
                  <span className={styles.cardCopy}><strong>{offer.title}</strong><span>{offer.text}</span></span>
                  <span className={styles.cardFoot}><span>{offer.detail}</span><span className={styles.cardArrow} aria-hidden="true"><ArrowUpLeft size={20} /></span></span>
                </button>
              );
            })}
          </div>
        </section>

        <section className={styles.processSection} aria-labelledby="process-heading">
          <div className={styles.sectionTitle}><div><span className={styles.kicker}>بعد از درخواست</span><h2 id="process-heading">مسیر کار چطور پیش می‌رود؟</h2></div></div>
          <div className={styles.processGrid}>
            {service.steps.map((step, index) => (
              <article className={styles.processItem} key={step.title}>
                <span className={styles.processNumber}>{String(index + 1).padStart(2, "0")}</span>
                <strong>{step.title}</strong><p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.faqSection} aria-labelledby="faq-heading">
          <div className={styles.faqHeading}><span className={styles.kicker}>سؤال‌های متداول</span><h2 id="faq-heading">پرسش‌های کوتاه، پاسخ‌های روشن</h2></div>
          <div className={styles.faqList}>
            {service.faqs.map((item, index) => (
              <details className={styles.faqItem} key={item.question}>
                <summary>
                  <span className={styles.faqIndex} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.faqQuestion} title={item.question}>{item.question}</span>
                  <span className={styles.faqChevron} aria-hidden="true"><ChevronDown size={19} /></span>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.finalCta} aria-labelledby="final-heading">
          <div className={styles.ctaContent}>
            <h2 id="final-heading">{service.ctaHook} <em>{service.ctaHighlight}</em></h2>
            <p>{service.ctaText}</p>
            <div className={styles.ctaActions}>
              <button type="button" onClick={() => openRequest()}>
                ثبت درخواست {service.title} <ArrowLeft size={19} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className={styles.ctaVisual} aria-hidden="true">
            <span className={styles.ctaOrb} />
            <div className={styles.ctaImage}>
              <Image src={service.image} alt="" fill loading="lazy" sizes="(max-width: 700px) 260px, 340px" className={styles.ctaArtwork} />
            </div>
          </div>
        </section>
      </div>

      <dialog ref={dialogRef} className={[styles.dialog, ui.modal].join(" ")} aria-labelledby="service-detail-dialog-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeRequest(); }}
        onCancel={(event) => { event.preventDefault(); if (!submitting) closeRequest(); }}>
        <div className={ui.frame} dir="rtl">
          <header className={ui.header}>
            <div className={ui.titleGroup}>
              <span className={ui.titleIcon} aria-hidden="true"><ClipboardCheck size={23} /></span>
              <h2 className={ui.title} id="service-detail-dialog-title">ثبت درخواست خدمات</h2>
            </div>
            <button className={ui.close} type="button" aria-label="بستن فرم" onClick={closeRequest} disabled={submitting}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          {trackingId ? (
            <div className={ui.success} role="status">
              <CheckCircle2 className={ui.successIcon} size={65} aria-hidden="true" />
              <h3>درخواست ثبت شد</h3>
              <p>کد پیگیری تو:</p>
              <strong className={ui.track}>{trackingId}</strong>
              <p>بعد از بررسی برای هماهنگی تماس می‌گیریم.</p>
              {dashboardTracking && <Link href="/me/services" className={ui.successAction}>پیگیری در خدمات من</Link>}
              <button type="button" className={ui.successAction} onClick={closeRequest}>بستن</button>
            </div>
          ) : (
            <form className={ui.form} onSubmit={submitRequest}>
              <div className={ui.columns}>
                <div className={ui.details}>
                  <div className={ui.field}>
                    <span className={ui.fieldLabel}>چه خدمتی نیاز دارید؟</span>
                    <div className={[ui.fieldInput, ui.readOnlyService].join(" ")}><HeroIcon size={18} aria-hidden="true" />{service.title}</div>
                  </div>
                  <ServiceSubcategoryPicker value={subcategory} onChange={setSubcategory}
                    options={service.offers.map((offer) => ({ value: offer.title, label: offer.title }))} disabled={submitting} />
                  {identity?.mode === "member" && (
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="service-linked-product">محصول مرتبط (اختیاری)</label>
                      <select className={ui.fieldInput} id="service-linked-product" value={productId}
                        onChange={(event) => setProductId(event.target.value)}>
                        <option value="">پروژه مستقل، بدون محصول</option>
                        {identity.products.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
                      </select>
                    </div>
                  )}
                  <div className={ui.contactGrid}>
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="detail-name">نام و نام خانوادگی <em className={ui.required}>*</em></label>
                      <input className={ui.fieldInput} id="detail-name" name="name" autoComplete="name"
                        maxLength={120} placeholder="نام و نام خانوادگی خودت" required />
                    </div>
                    <div className={ui.field}>
                      <label className={ui.fieldLabel} htmlFor="detail-contact">شماره تماس یا ایمیل <em className={ui.required}>*</em></label>
                      <input className={ui.fieldInput} id="detail-contact" name="contact" autoComplete="email"
                        maxLength={160} placeholder="شماره تماس یا ایمیل" required />
                    </div>
                  </div>
                  <div className={ui.field}>
                    <label className={ui.fieldLabel} htmlFor="detail-description">درباره پروژه یا نیازت بنویس <em className={ui.required}>*</em></label>
                    <textarea className={[ui.fieldInput, ui.textarea].join(" ")} id="detail-description" name="description"
                      minLength={5} maxLength={3500} rows={4}
                      placeholder="دنبال چه نتیجه‌ای هستی؟ الان در چه مرحله‌ای هستی و چه کمکی لازم داری؟" required />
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
                <button type="submit" disabled={submitting || !identity} className={ui.submit}>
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
