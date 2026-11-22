"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { loadServiceIdentity, submitServiceIntake, type ServiceIdentity } from "@/lib/services/client-intake";
import { ServiceConsultationFields } from "@/components/services/ServiceConsultationFields";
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [subcategory, setSubcategory] = useState("");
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
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }
  function closeRequest() {
    if (!submitting) dialogRef.current?.close();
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
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const description = String(data.get("description") || "").trim();
    if (!description) {
      setError("لطفاً درباره نیازت چند خط بنویس.");
      return;
    }
    const selected = service.offers.some((item) => item.title === subcategory) || subcategory === "سایر" ? subcategory : "";
    setSubmitting(true);
    setError("");
    try {
      if(!identity)throw new Error(identityError||"لطفاً صبر کن تا اطلاعات حساب بررسی شود.");
      const submitted=await submitServiceIntake({
        identity,serviceId:service.id,subcategory:selected,productId,
        name:String(data.get("name")||"").trim(),contact:String(data.get("contact")||"").trim(),
        description,serviceName:service.title,slotId,attachment,
      });
      setDashboardTracking(submitted.dashboard);
      setTrackingId(submitted.id);
    } catch (cause) {
      setError(cause instanceof Error?cause.message:"اتصال برقرار نشد. لطفاً دوباره تلاش کن.");
    } finally {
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

      <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="service-detail-dialog-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeRequest(); }}
        onCancel={(event) => { if (submitting) event.preventDefault(); }}>
        <div className={styles.dialogPanel} dir="rtl">
          <button className={styles.dialogClose} type="button" aria-label="بستن فرم" onClick={closeRequest} disabled={submitting}><X size={21} aria-hidden="true" /></button>
          {trackingId ? (
            <div className={styles.dialogSuccess} role="status">
              <CheckCircle2 size={43} aria-hidden="true" />
              <h2 id="service-detail-dialog-title">درخواست ثبت شد</h2>
              <p>کد پیگیری تو:</p><strong dir="ltr">{trackingId}</strong>
              <p>بعد از بررسی برای هماهنگی تماس می‌گیریم.</p>
              {dashboardTracking&&<Link href="/me/services" className={styles.dialogSubmit}>پیگیری در خدمات من <ArrowLeft size={17}/></Link>}
              <button type="button" className={styles.dialogSubmit} onClick={closeRequest}>بستن</button>
            </div>
          ) : (
            <>
              <h2 id="service-detail-dialog-title" className={styles.dialogTitle}>درخواست {service.title}</h2>
              <form className={styles.requestForm} onSubmit={submitRequest}>
                <div className={styles.serviceLabel}><span>دسته خدمات</span><strong>{service.title}</strong></div>
                <ServiceSubcategoryPicker value={subcategory} onChange={setSubcategory} options={service.offers.map((offer) => ({ value: offer.title, label: offer.title }))} disabled={submitting} />
                {identity?.mode==="member"&&<div className={styles.formField}><label htmlFor="service-linked-product">محصول مرتبط</label><select id="service-linked-product" value={productId} onChange={event=>setProductId(event.target.value)}><option value="">پروژه مستقل، بدون محصول</option>{identity.products.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></div>}
                <div className={styles.formFields}>
                  <div className={styles.formField}>
                    <label htmlFor="detail-name">نام شما</label>
                    <input id="detail-name" name="name" autoComplete="name" maxLength={120} placeholder="نام و نام خانوادگی" required />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="detail-contact">راه ارتباطی</label>
                    <input id="detail-contact" name="contact" maxLength={160} placeholder="شماره تماس یا ایمیل" required />
                  </div>
                </div>
                <div className={styles.formField}>
                  <label htmlFor="detail-description">شرح درخواست</label>
                  <textarea id="detail-description" name="description" maxLength={3500} rows={3} placeholder="چه چیزی می‌خواهی ساخته، اصلاح یا انجام شود؟" required />
                  <ServiceConsultationFields slotId={slotId} onSlotIdChange={setSlotId} attachment={attachment} onAttachmentChange={setAttachment} disabled={submitting} />
                </div>
                {identityError&&<p className={styles.formError} role="alert">{identityError}</p>}
                {error ? <p className={styles.formError} role="alert">{error}</p> : null}
                <button type="submit" disabled={submitting||!identity} className={styles.dialogSubmit}>
                  {submitting ? <><LoaderCircle size={19} className={styles.spinner} aria-hidden="true" /> در حال ثبت...</> : <>ثبت درخواست <ArrowLeft size={19} aria-hidden="true" /></>}
                </button>
              </form>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
