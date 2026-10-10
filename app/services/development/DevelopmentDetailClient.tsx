"use client";

import { useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Blocks,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronDown,
  Code2,
  Compass,
  Globe2,
  MonitorSmartphone,
  Link2,
  RefreshCcw,
  Palette,
  Gauge,
  Layers3,
  Rocket,
  Search,
  ShieldCheck,
  TimerReset,
  Workflow,
  X,
  LoaderCircle,
} from "lucide-react";
import styles from "./development.module.css";
import ServiceSubcategoryPicker from "@/components/services/ServiceSubcategoryPicker";

const SERVICE_CATEGORY = "برنامه‌نویسی";
const OTHER_SUBCATEGORY = "سایر";

const problems = [
  {
    id: "01",
    title: "ایده داری، از کجا شروع کنی؟",
    text: "نمی‌دانی برای نسخه اول چه قابلیت‌هایی لازم است؟",
    answer: "امکانات ضروری و اولین قدم ساخت را مشخص می‌کنیم.",
    icon: <Compass size={23} aria-hidden="true" />,
  },
  {
    id: "02",
    title: "پروژه‌ات طول کشیده؟",
    text: "محدوده کار و زمان تحویل مشخص نیست؟",
    answer: "کار را مرحله‌بندی می‌کنیم و خروجی هر مرحله را مشخص می‌کنیم.",
    icon: <TimerReset size={23} aria-hidden="true" />,
  },
  {
    id: "03",
    title: "محصول فعلی‌ات نیاز به تغییر دارد؟",
    text: "سرعت پایین، مشکلات فنی یا امکانات ناکافی؟",
    answer: "مشکلات را بررسی می‌کنیم و راه‌حل فنی پیشنهاد می‌دهیم.",
    icon: <Layers3 size={23} aria-hidden="true" />,
  },
];

const offerings = [
  {
    number: "01",
    detail: "فروشگاه و پنل مدیریت",
    title: "طراحی سایت و فروشگاه",
    text: "سایت شرکتی و فروشگاه با طراحی ریسپانسیو و پنل مدیریت.",
    icon: <Globe2 size={22} aria-hidden="true" />,
  },
  {
    number: "02",
    detail: "اپلیکیشن Android و iOS",
    title: "توسعه اپلیکیشن موبایل",
    text: "اپلیکیشن کاربردی برای کاربران Android و iOS.",
    icon: <MonitorSmartphone size={22} aria-hidden="true" />,
  },
  {
    number: "03",
    detail: "نسخه اولیه قابل استفاده",
    title: "ساخت MVP",
    text: "نسخه اولیه با امکانات ضروری برای آزمودن ایده.",
    icon: <Rocket size={22} aria-hidden="true" />,
  },
  {
    number: "04",
    detail: "سامانه و داشبورد اختصاصی",
    title: "نرم‌افزار اختصاصی",
    text: "سامانه‌ها و داشبوردهای متناسب با کار تیم شما.",
    icon: <Blocks size={22} aria-hidden="true" />,
  },
  {
    number: "05",
    detail: "یکپارچه‌سازی سرویس‌ها",
    title: "اتصال API و سرویس‌ها",
    text: "یکپارچه‌سازی ابزارها و خودکارسازی فرایندها.",
    icon: <Link2 size={22} aria-hidden="true" />,
  },
  {
    number: "06",
    detail: "توسعه امکانات جدید",
    title: "بازطراحی و توسعه محصول",
    text: "بهبود محصول فعلی و افزودن امکانات جدید.",
    icon: <RefreshCcw size={22} aria-hidden="true" />,
  },
  {
    number: "07",
    detail: "رابط کاربری و پروتوتایپ",
    title: "طراحی UI/UX",
    text: "طراحی رابط کاربری، وایرفریم و نمونه اولیه.",
    icon: <Palette size={22} aria-hidden="true" />,
  },
  {
    number: "08",
    detail: "عیب‌یابی و بهبود عملکرد",
    title: "بهینه‌سازی و رفع باگ",
    text: "بررسی مشکلات فنی، بهبود سرعت و پایداری.",
    icon: <Gauge size={22} aria-hidden="true" />,
  },
];

const principles = [
  {
    number: "۱",
    title: "اول مسئله را می‌فهمیم",
    text: "مشخص می‌کنیم محصول قرار است چه مشکلی را حل کند.",
    icon: <Search size={23} aria-hidden="true" />,
  },
  {
    number: "۲",
    title: "به اندازه نیاز می‌سازیم",
    text: "امکانات اصلی را با توجه به نیاز و بودجه انتخاب می‌کنیم.",
    icon: <Layers3 size={23} aria-hidden="true" />,
  },
  {
    number: "۳",
    title: "تحویل را روشن می‌کنیم",
    text: "زمان، هزینه و خروجی کار را قبل از شروع توافق می‌کنیم.",
    icon: <ShieldCheck size={23} aria-hidden="true" />,
  },
];

const steps = [
  { id: "۰۱", title: "شناخت پروژه", text: "درباره مسئله، مخاطب و نتیجه مورد انتظار صحبت می‌کنیم.", icon: <Search size={23} aria-hidden="true" /> },
  { id: "۰۲", title: "نقشه اجرا", text: "امکانات، محدوده کار، زمان و برآورد هزینه مشخص می‌شود.", icon: <Workflow size={23} aria-hidden="true" /> },
  { id: "۰۳", title: "طراحی و ساخت", text: "بعد از توافق، توسعه و بررسی امکانات به‌صورت مرحله‌ای پیش می‌رود.", icon: <Code2 size={23} aria-hidden="true" /> },
  { id: "۰۴", title: "تحویل و ادامه", text: "خروجی‌های توافق‌شده تحویل داده می‌شوند و ادامه مسیر مشخص می‌شود.", icon: <CheckCircle2 size={23} aria-hidden="true" /> },
];

const faqs = [
  {
    question: "برای شروع باید همه امکانات محصولم را بدانم؟",
    answer: "نه. مسئله یا ایده اولیه را توضیح بده. در مرحله بررسی، درباره کاربران، امکانات ضروری و اولویت‌های اجرا گفت‌وگو می‌کنیم.",
  },
  {
    question: "هزینه و مدت زمان توسعه چطور مشخص می‌شود؟",
    answer: "بعد از بررسی نوع محصول، پیچیدگی فنی، تعداد امکانات و محدوده همکاری، برآورد هزینه و زمان‌بندی ارائه می‌شود.",
  },
  {
    question: "اگر فقط یک نسخه اولیه بخواهم چه؟",
    answer: "می‌توان پروژه را با یک MVP و امکانات ضروری شروع کرد و توسعه بخش‌های دیگر را برای مرحله بعد برنامه‌ریزی کرد.",
  },
  {
    question: "پشتیبانی و افزودن قابلیت‌های جدید هم انجام می‌شود؟",
    answer: "بر اساس نیاز پروژه، می‌توان شرایط پشتیبانی و توسعه‌های بعدی را در توافق جداگانه مشخص کرد.",
  },
];

export default function DevelopmentDetailClient() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [subcategory, setSubcategory] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  function openRequest(selected = "") {
    setSubcategory(selected);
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
    const description = String(data.get("description") || "").trim();
    if (!description) {
      setError("لطفاً نیازت را کوتاه توضیح بده.");
      return;
    }
    const selected = offerings.some((item) => item.title === subcategory) || subcategory === OTHER_SUBCATEGORY
      ? subcategory : "";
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
          subject: "درخواست خدمات برنامه‌نویسی",
          message: `دسته خدمات: ${SERVICE_CATEGORY}\nزیرگروه: ${selected || "انتخاب نشده"}\n\nشرح درخواست:\n${description}`,
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { trackingId?: string; message?: string };
      if (!response.ok || !result.trackingId) {
        setError(result.message || "درخواست ثبت نشد. دوباره تلاش کن.");
        return;
      }
      setTrackingId(result.trackingId);
    } catch {
      setError("ارتباط برقرار نشد. اتصال اینترنت را بررسی کن.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="مسیر صفحه">
          <Link href="/">خانه</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <Link href="/services">خدمات رواج</Link>
          <ChevronLeft size={14} aria-hidden="true" />
          <span aria-current="page">برنامه‌نویسی و توسعه محصول</span>
        </nav>

        <section className={styles.hero} aria-labelledby="development-title">
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}>برنامه‌نویسی برای استارتاپ‌ها و کسب‌وکارها</span>
            <h1 id="development-title"><span>ایده‌ات را بساز.</span> آماده رشدش کن.</h1>
            <p className={styles.heroLead}>طراحی و توسعه سایت، اپلیکیشن و نرم‌افزار اختصاصی.</p>
            <p className={styles.heroDescription}>
              ایده‌ات تازه شکل گرفته یا محصولت به توسعه نیاز دارد؟ بگو چه چیزی می‌خواهی بسازی تا درباره امکانات، هزینه و مسیر اجرا صحبت کنیم.
            </p>
            <div className={styles.heroActions}>
              <button type="button" onClick={() => openRequest()} className={styles.primaryButton}>
                ثبت درخواست برنامه‌نویسی <ArrowLeft size={19} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.heroVisual}>
            <div className={styles.heroGlow} aria-hidden="true" />
            <div className={styles.imageStage}>
              <Image
                src="/images/services/service-development.webp"
                alt="تصویر سه‌بعدی لپ‌تاپ بنفش برای خدمت برنامه‌نویسی رواج"
                fill
                priority
                sizes="(max-width: 780px) 78vw, (max-width: 1280px) 36vw, 510px"
              />
            </div>
            <div className={styles.floatingCode} aria-hidden="true"><Code2 size={22} /></div>
          </div>
        </section>

        <section className={styles.problems} aria-labelledby="problem-heading">
          <div className={styles.sectionIntro}>
            <span className={styles.kicker}>قبل از شروع پروژه</span>
            <h2 id="problem-heading">ساخت محصولت <em>کجا گیر کرده؟</em></h2>
            <p>از انتخاب امکانات تا تحویل پروژه، می‌توانیم کمک کنیم.</p>
          </div>
          <div className={styles.problemGrid}>
            {problems.map((item) => (
              <article key={item.id} className={styles.problemCard}>
                <div className={styles.problemHead}><span>{item.icon}</span><small>{item.id}</small></div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <div className={styles.problemSolution}><Check size={17} aria-hidden="true" /><span>{item.answer}</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.offeringsSection} id="development-offerings" aria-labelledby="offerings-heading">
          <div className={styles.sectionIntro}>
            <span className={styles.kicker}>خدمات برنامه‌نویسی رواج</span>
            <h2 id="offerings-heading">برای ساخت محصولت، <em>چه نیاز داری؟</em></h2>
            <p>از بین خدمات زیر، گزینه مناسب پروژه‌ات را انتخاب کن.</p>
          </div>
          <div className={styles.offeringGrid}>
            {offerings.map((item) => (
              <button type="button" className={styles.offeringCard} key={item.number} onClick={() => openRequest(item.title)} aria-label={`ثبت درخواست ${item.title}`}>
                <div className={styles.offeringTop}>
                  <span className={styles.offeringIcon}>{item.icon}</span>
                  <span className={styles.offeringNumber}>{item.number}</span>
                </div>
                <div className={styles.offeringBody}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
                <div className={styles.offeringBottom}>
                  <span>{item.detail}</span>
                  <span className={styles.offeringArrow} aria-hidden="true"><ArrowLeft size={18} /></span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.statementSection} aria-labelledby="statement-heading">
          <div className={styles.statementContent}>
            <span className={styles.kicker}>روش همکاری</span>
            <h2 id="statement-heading">از نیازسنجی تا <em>تحویل محصول</em></h2>
            <p>اول محدوده پروژه را روشن می‌کنیم، بعد سراغ طراحی و توسعه می‌رویم.</p>
            <button type="button" onClick={() => openRequest()}>درباره پروژه‌ات بگو <ArrowLeft size={18} aria-hidden="true" /></button>
          </div>
          <div className={styles.principleList}>
            {principles.map((item) => (
              <div className={styles.principle} key={item.number}>
                <span className={styles.principleIcon}>{item.icon}</span>
                <div><h3>{item.title}</h3><p>{item.text}</p></div>
                <span className={styles.principleIndex}>{item.number}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.processSection} aria-labelledby="process-heading">
          <div className={styles.sectionIntro}>
            <span className={styles.kicker}>مسیر همکاری</span>
            <h2 id="process-heading">از گفت‌وگوی اول تا <em>تحویل محصول</em></h2>
            <p>زمان و هزینه پس از بررسی پروژه اعلام می‌شود.</p>
          </div>
          <div className={styles.steps}>
            {steps.map((step) => (
              <article className={styles.step} key={step.id}>
                <div className={styles.stepTop}><span className={styles.stepNumber}>{step.id}</span><span className={styles.stepIcon}>{step.icon}</span></div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.faqSection} id="development-questions" aria-labelledby="faq-heading">
          <div className={styles.sectionIntro}>
            <span className={styles.kicker}>سؤال‌های متداول</span>
            <h2 id="faq-heading">سؤال‌های <em>پرتکرار</em></h2>
          </div>
          <div className={styles.faqGrid}>
            {faqs.map((item, index) => (
              <details className={styles.faqItem} key={item.question}>
                <summary>
                  <span className={styles.faqNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.faqQuestion} title={item.question}>{item.question}</span>
                  <span className={styles.faqToggle} aria-hidden="true"><ChevronDown size={19} strokeWidth={2.2} /></span>
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.finalCta} aria-labelledby="cta-heading">
          <div className={styles.finalDecoration} aria-hidden="true"><Code2 size={30} /></div>
          <div>
            <span>برای شروع</span>
            <h2 id="cta-heading">برای ساخت محصولت آماده‌ای؟</h2>
            <p>نیازت را بگو تا درباره راه اجرا و هزینه صحبت کنیم.</p>
          </div>
          <button type="button" onClick={() => openRequest()}>ثبت درخواست <ArrowLeft size={19} aria-hidden="true" /></button>
        </section>
      </div>
      <dialog
        ref={dialogRef}
        className={styles.requestDialog}
        aria-labelledby="development-request-title"
        onClick={(event) => { if (event.target === event.currentTarget) closeRequest(); }}
        onCancel={(event) => { if (submitting) event.preventDefault(); }}
      >
        <div className={styles.dialogPanel} dir="rtl">
          <button type="button" className={styles.dialogClose} onClick={closeRequest} aria-label="بستن فرم درخواست" disabled={submitting}>
            <X size={21} aria-hidden="true" />
          </button>
          {trackingId ? (
            <div className={styles.dialogSuccess} role="status">
              <CheckCircle2 size={40} aria-hidden="true" />
              <h2 id="development-request-title">درخواست ثبت شد</h2>
              <p>کد پیگیری درخواستت:</p>
              <strong dir="ltr" className={styles.dialogTracking}>{trackingId}</strong>
              <p>پس از بررسی، برای هماهنگی با تو تماس می‌گیریم.</p>
              <button type="button" className={styles.dialogSubmit} onClick={closeRequest}>بستن</button>
            </div>
          ) : (
            <>
              <h2 id="development-request-title" className={styles.dialogTitle}>ثبت درخواست برنامه‌نویسی</h2>
              <p className={styles.dialogSubtitle}>درباره پروژه‌ات چند خط بنویس تا بررسی کنیم.</p>
              <form className={styles.requestForm} onSubmit={submitRequest}>
                <div className={styles.serviceType}><span>دسته خدمات</span><strong>{SERVICE_CATEGORY}</strong></div>
                <ServiceSubcategoryPicker value={subcategory} onChange={setSubcategory} options={offerings.map((item) => ({ value: item.title, label: item.title }))} disabled={submitting} />
                <div className={styles.formFields}>
                  <div className={styles.formField}>
                    <label htmlFor="development-name">نام شما</label>
                    <input id="development-name" name="name" autoComplete="name" placeholder="نام و نام خانوادگی" maxLength={120} required />
                  </div>
                  <div className={styles.formField}>
                    <label htmlFor="development-contact">راه ارتباطی</label>
                    <input id="development-contact" name="contact" placeholder="شماره تماس یا ایمیل" maxLength={160} required />
                  </div>
                </div>
                <div className={styles.formField}>
                  <label htmlFor="development-description">شرح درخواست</label>
                  <textarea id="development-description" name="description" rows={3} maxLength={3500} placeholder="چه چیزی نیاز داری و قرار است چه کاری انجام شود؟" required />
                </div>
                {error && <p className={styles.formError} role="alert">{error}</p>}
                <button type="submit" className={styles.dialogSubmit} disabled={submitting}>
                  {submitting ? <><LoaderCircle size={18} className={styles.spinner} aria-hidden="true" /> در حال ثبت...</> : <>ثبت درخواست <ArrowLeft size={18} aria-hidden="true" /></>}
                </button>
              </form>
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
