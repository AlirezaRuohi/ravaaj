"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  Blocks,
  Boxes,
  Check,
  CheckCircle2,
  ChevronLeft,
  Code2,
  Compass,
  Folders,
  Globe2,
  Layers3,
  Link2,
  MessageCircle,
  MonitorSmartphone,
  MousePointer2,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WandSparkles,
  Workflow,
} from "lucide-react";
import styles from "./development.module.css";

const CONTACT_URL = "/contact?subject=collaboration";

const showcases = [
  { label: "وب‌سایت و فروشگاه", type: "وب", headline: "یک تجربه سریع و روان برای مشتریانت", detail: "از سایت شرکتی تا فروشگاه و پنل‌های مدیریتی، متناسب با مسیر کسب‌وکارت.", icon: <Globe2 size={18} aria-hidden="true" /> },
  { label: "اپلیکیشن موبایل", type: "موبایل", headline: "محصولت همیشه همراه کاربر باشد", detail: "طراحی و توسعه تجربه موبایلی بر اساس نیازهای واقعی کاربران.", icon: <Smartphone size={18} aria-hidden="true" /> },
  { label: "نسخه اولیه MVP", type: "MVP", headline: "ایده را زودتر در دنیای واقعی بسنج", detail: "تمرکز روی امکانات ضروری و آماده‌سازی اولین نسخه قابل استفاده.", icon: <Rocket size={18} aria-hidden="true" /> },
  { label: "سامانه اختصاصی", type: "سازمانی", headline: "کارهای پیچیده را ساده‌تر مدیریت کن", detail: "توسعه داشبوردها، ابزارهای داخلی و ارتباط بین سیستم‌ها.", icon: <Blocks size={18} aria-hidden="true" /> },
];

const services = [
  { number: "۰۱", title: "طراحی سایت و فروشگاه", text: "وب‌سایت شرکتی، فروشگاه آنلاین و پنل‌های کاربردی با توجه به نیاز واقعی مشتری.", icon: <Globe2 size={23} aria-hidden="true" /> },
  { number: "۰۲", title: "اپلیکیشن موبایل", text: "طراحی و پیاده‌سازی اپلیکیشن متناسب با جریان کار و کاربران Android و iOS.", icon: <MonitorSmartphone size={23} aria-hidden="true" /> },
  { number: "۰۳", title: "ساخت نسخه اولیه (MVP)", text: "انتخاب امکانات اصلی، ساخت نسخه اولیه و آماده‌سازی محصول برای آزمون ایده.", icon: <Rocket size={23} aria-hidden="true" /> },
  { number: "۰۴", title: "سامانه و نرم‌افزار اختصاصی", text: "ساخت داشبورد، سیستم مدیریت و ابزارهای اختصاصی متناسب با فرایندهای سازمان.", icon: <Boxes size={23} aria-hidden="true" /> },
  { number: "۰۵", title: "اتصال سیستم‌ها و API", text: "یکپارچه‌سازی نرم‌افزارها و اتصال سرویس‌ها برای کاهش کارهای تکراری.", icon: <Link2 size={23} aria-hidden="true" /> },
  { number: "۰۶", title: "بازطراحی و توسعه محصول", text: "بهبود تجربه کاربری، افزودن قابلیت‌های جدید و ارتقای بخش‌های مورد نیاز.", icon: <WandSparkles size={23} aria-hidden="true" /> },
];

const steps = [
  { number: "۱", label: "شناخت نیاز", detail: "هدف پروژه، مخاطب و امکانات لازم را مشخص می‌کنیم.", icon: <Search size={24} aria-hidden="true" /> },
  { number: "۲", label: "تعریف مسیر", detail: "راهکار، محدوده کار و پیشنهاد اجرا را بررسی می‌کنیم.", icon: <Compass size={24} aria-hidden="true" /> },
  { number: "۳", label: "طراحی و توسعه", detail: "پس از توافق، پیاده‌سازی و بررسی مرحله‌ای انجام می‌شود.", icon: <Code2 size={24} aria-hidden="true" /> },
  { number: "۴", label: "تحویل و ادامه مسیر", detail: "محصول و اقلام توافق‌شده تحویل داده می‌شود.", icon: <CheckCircle2 size={24} aria-hidden="true" /> },
];

const benefits = [
  { title: "مسیر روشن برای ساخت محصول", text: "از همان ابتدا مشخص می‌کنیم چه چیزی باید ساخته شود و کدام بخش‌ها اولویت دارند.", icon: <Workflow size={21} aria-hidden="true" /> },
  { title: "تمرکز روی تجربه کاربر", text: "طراحی و عملکرد را کنار هم می‌بینیم تا محصول برای استفاده روزمره مناسب باشد.", icon: <MousePointer2 size={21} aria-hidden="true" /> },
  { title: "امکان رشد مرحله‌ای", text: "دامنه پروژه را می‌توان بر پایه نیاز، بودجه و اولویت‌های هر مرحله تعریف کرد.", icon: <Layers3 size={21} aria-hidden="true" /> },
];

const deliverables = [
  "نسخه قابل استفاده مطابق محدوده توافق‌شده",
  "طراحی رابط و مسیرهای اصلی کاربر، در صورت توافق",
  "دسترسی‌ها و مستندات فنی مرتبط با پروژه",
  "آزمون و بررسی امکانات توافق‌شده",
];

const faqs = [
  { q: "هزینه برنامه‌نویسی چطور مشخص می‌شود؟", a: "هزینه به نوع محصول، تعداد قابلیت‌ها، پیچیدگی فنی و محدوده همکاری بستگی دارد. ابتدا نیاز پروژه بررسی می‌شود و سپس پیشنهاد هزینه ارائه خواهد شد." },
  { q: "اگر ایده‌ام هنوز کامل نیست، می‌توانم شروع کنم؟", a: "بله. می‌توانی مسئله‌ای را که می‌خواهی حل کنی توضیح بدهی تا درباره امکانات ضروری و مسیر شروع پروژه گفت‌وگو کنیم." },
  { q: "مدت زمان اجرای پروژه چقدر است؟", a: "زمان‌بندی بعد از مشخص شدن نیازها، امکانات و مراحل اجرا برآورد می‌شود و همراه با پیشنهاد پروژه مطرح خواهد شد." },
  { q: "بعد از تحویل، توسعه یا پشتیبانی هم ممکن است؟", a: "در صورت نیاز می‌توان درباره پشتیبانی، رفع اشکال یا توسعه مرحله بعدی به‌صورت جداگانه توافق کرد." },
];

export default function DevelopmentDetailClient() {
  const [activeShowcase, setActiveShowcase] = useState(0);
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    if (!autoplay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      setActiveShowcase((index) => (index + 1) % showcases.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [autoplay]);

  const selected = showcases[activeShowcase];

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.container}>
        <nav aria-label="مسیر صفحه" className={styles.breadcrumb}>
          <Link href="/">خانه</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <Link href="/services">خدمات رواج</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span aria-current="page">برنامه‌نویسی و توسعه محصول</span>
        </nav>

        <section className={styles.hero} aria-labelledby="development-hero-title">
          <div className={styles.heroCopy}>
            <span className={styles.overline}><Sparkles size={15} aria-hidden="true" /> خدمات تخصصی رواج</span>
            <h1 id="development-hero-title">برنامه‌نویسی و <span>توسعه محصول</span></h1>
            <h2 className={styles.heroHook}>از ایده تا محصولی که واقعاً کار می‌کند.</h2>
            <p className={styles.heroText}>
              برای ساخت سایت، اپلیکیشن یا نرم‌افزار اختصاصی برنامه داری؟
              نیاز کسب‌وکارت را با ما در میان بگذار تا برای طراحی، توسعه و رسیدن به یک محصول قابل استفاده مسیر مناسبی پیدا کنیم.
            </p>
            <div className={styles.heroActions}>
              <Link className={styles.primaryAction} href={CONTACT_URL}>
                گفت‌وگو درباره پروژه <ArrowLeft size={19} aria-hidden="true" />
              </Link>
              <a className={styles.secondaryAction} href="#development-services">
                خدمات قابل سفارش <ChevronLeft size={19} aria-hidden="true" />
              </a>
            </div>
            <div className={styles.heroTrust} aria-label="حوزه‌های همکاری">
              <span><Check size={14} aria-hidden="true" /> استارتاپ و کسب‌وکار</span>
              <span><Check size={14} aria-hidden="true" /> وب و موبایل</span>
              <span><Check size={14} aria-hidden="true" /> توسعه متناسب با نیاز</span>
            </div>
          </div>

          <div className={styles.heroStage}>
            <div className={styles.stageHalo} aria-hidden="true" />
            <div className={styles.stagePlatform} aria-hidden="true" />
            <div className={styles.heroArt}>
              <Image
                src="/images/services/service-development.webp"
                alt="لپ‌تاپ سه‌بعدی بنفش، نماد برنامه‌نویسی و توسعه محصول در رواج"
                fill
                priority
                sizes="(max-width: 780px) 78vw, (max-width: 1300px) 36vw, 490px"
              />
            </div>
            <div className={styles.stageTileTop} aria-hidden="true"><Code2 size={23} /></div>
            <div className={styles.stageTileSide} aria-hidden="true"><CheckCircle2 size={22} /></div>
            <div className={styles.stageInfo} key={activeShowcase} aria-live="off">
              <span className={styles.stageType}>{selected.icon}{selected.type}</span>
              <strong>{selected.headline}</strong>
              <p>{selected.detail}</p>
            </div>
            <div className={styles.stageDots} aria-label="انتخاب نوع پروژه">
              {showcases.map((item, index) => (
                <button
                  type="button"
                  key={item.type}
                  aria-label={item.label}
                  aria-pressed={activeShowcase === index}
                  title={item.label}
                  className={activeShowcase === index ? styles.stageDotActive : styles.stageDot}
                  onClick={() => { setActiveShowcase(index); setAutoplay(false); }}
                />
              ))}
            </div>
          </div>
        </section>

        <div className={styles.quickBenefits}>
          <div><ShieldCheck size={24} aria-hidden="true" /><p><strong>محدوده شفاف</strong><span>تعریف دقیق نیاز و خروجی</span></p></div>
          <div><Layers3 size={24} aria-hidden="true" /><p><strong>توسعه مرحله‌ای</strong><span>اولویت‌بندی متناسب با پروژه</span></p></div>
          <div><MousePointer2 size={24} aria-hidden="true" /><p><strong>تجربه کاربردی</strong><span>توجه به مسیر واقعی کاربران</span></p></div>
        </div>

        <section className={styles.offerings} id="development-services" aria-labelledby="offerings-heading">
          <div className={styles.sectionHeading}>
            <div>
              <span className={styles.kicker}>چه چیزی می‌خواهی بسازی؟</span>
              <h2 id="offerings-heading">خدمات برنامه‌نویسی، متناسب با ایده تو</h2>
            </div>
            <p>از یک وب‌سایت ساده تا نرم‌افزاری با امکانات اختصاصی، می‌توانیم درباره محدوده و مسیر اجرای پروژه صحبت کنیم.</p>
          </div>
          <div className={styles.servicesGrid}>
            {services.map((service) => (
              <article key={service.number} className={styles.serviceItem}>
                <span className={styles.serviceIcon}>{service.icon}</span>
                <span className={styles.serviceNumber}>{service.number}</span>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <Link href={CONTACT_URL} aria-label={`مشاوره برای ${service.title}`}>
                  بررسی این خدمت <ArrowUpLeft size={16} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.focusSection} aria-labelledby="focus-heading">
          <div className={styles.focusIntro}>
            <span className={styles.kicker}>مسئله تو مهم‌تر از ابزار است</span>
            <h2 id="focus-heading">فقط کدنویسی نه؛ <span>ساختن چیزی که به کارت بیاید.</span></h2>
            <p>شروع یک پروژه دیجیتال با انتخاب فناوری نیست؛ با شناخت مسئله، مخاطب و نتیجه‌ای است که می‌خواهی به آن برسی.</p>
            <Link href={CONTACT_URL}>درباره ایده‌ات صحبت کنیم <ArrowLeft size={18} aria-hidden="true" /></Link>
          </div>
          <div className={styles.focusList}>
            {benefits.map((item) => (
              <div key={item.title}>
                <span>{item.icon}</span>
                <div><h3>{item.title}</h3><p>{item.text}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.processSection} id="development-process" aria-labelledby="process-heading">
          <div className={styles.sectionHeading}>
            <div><span className={styles.kicker}>مسیر همکاری</span><h2 id="process-heading">از اولین گفت‌وگو تا تحویل محصول</h2></div>
            <p>مراحل بر اساس نوع و اندازه پروژه تنظیم می‌شوند.</p>
          </div>
          <div className={styles.processGrid}>
            {steps.map((step) => (
              <article className={styles.processStep} key={step.number}>
                <div className={styles.processTop}><span>{step.icon}</span><b>{step.number}</b></div>
                <h3>{step.label}</h3>
                <p>{step.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.deliverables} aria-labelledby="delivery-heading">
          <div className={styles.deliveryCopy}>
            <span className={styles.kicker}>خروجی همکاری</span>
            <h2 id="delivery-heading">آخر پروژه، دقیقاً چه چیزی تحویل می‌گیری؟</h2>
            <p>اقلام تحویلی در پیشنهاد و توافق هر پروژه مشخص می‌شوند. موارد زیر بسته به نوع سفارش می‌توانند بخشی از خروجی کار باشند.</p>
          </div>
          <div className={styles.deliveryList}>
            {deliverables.map((item) => <div key={item}><CheckCircle2 size={19} aria-hidden="true" /><span>{item}</span></div>)}
          </div>
        </section>

        <section className={styles.proofSection} aria-label="نمونه کارها و بازخورد مشتریان">
          <div className={styles.proofPanel}>
            <div className={styles.proofIcon}><Folders size={28} aria-hidden="true" /></div>
            <div>
              <span className={styles.kicker}>نمونه‌کارها</span>
              <h2>نتیجه کار را از نزدیک ببین</h2>
              <p>نمونه‌کارهای قابل انتشار، پس از دریافت تأیید صاحبان پروژه در این بخش قرار می‌گیرند.</p>
            </div>
            <Link href={CONTACT_URL}>درباره پروژه مشابه بپرس <ArrowLeft size={17} aria-hidden="true" /></Link>
          </div>
          <div className={styles.proofPanel}>
            <div className={styles.proofIcon}><MessageCircle size={28} aria-hidden="true" /></div>
            <div>
              <span className={styles.kicker}>تجربه همکاری</span>
              <h2>نظرات مشتریان</h2>
              <p>بازخوردهای واقعی و تأییدشده مشتریان پس از آماده‌شدن در همین بخش نمایش داده می‌شوند.</p>
            </div>
            <a href="#development-questions">سؤال‌های متداول <ArrowLeft size={17} aria-hidden="true" /></a>
          </div>
        </section>

        <section className={styles.faqSection} id="development-questions" aria-labelledby="faq-heading">
          <div className={styles.faqIntro}>
            <span className={styles.kicker}>پیش از شروع</span>
            <h2 id="faq-heading">چند سؤال که احتمالاً تو هم داری</h2>
            <p>جواب کوتاه برای تصمیم‌گیری راحت‌تر.</p>
          </div>
          <div className={styles.faqList}>
            {faqs.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary><span>{item.q}</span><span className={styles.faqExpand} aria-hidden="true">+</span></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.finalCta} aria-label="شروع همکاری برای پروژه برنامه‌نویسی">
          <div className={styles.ctaDeco} aria-hidden="true"><Code2 size={34} /></div>
          <div><span>نوبت ایده توست</span><h2>برای ساخت محصولت آماده‌ای؟</h2><p>از ایده‌ات بگو تا ببینیم چه مسیری برای شروع مناسب‌تر است.</p></div>
          <Link href={CONTACT_URL}>گفت‌وگو درباره پروژه <ArrowLeft size={19} aria-hidden="true" /></Link>
        </section>
      </div>
    </main>
  );
}
