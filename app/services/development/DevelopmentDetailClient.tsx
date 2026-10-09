"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  Blocks,
  Check,
  CheckCircle2,
  ChevronLeft,
  CircleCheck,
  Code2,
  Compass,
  Folders,
  Globe2,
  Layers3,
  Link2,
  MessageCircle,
  MousePointer2,
  Gauge,
  MonitorSmartphone,
  Rocket,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TimerReset,
  WandSparkles,
  Workflow,
} from "lucide-react";
import styles from "./development.module.css";

const CONTACT_URL = "/contact?subject=collaboration";

const directions = [
  {
    label: "وب‌سایت و فروشگاه",
    title: "از اولین بازدید تا اولین مشتری",
    detail: "یک تجربه آنلاین منظم که مخاطب بتواند راحت‌تر شما را بشناسد و اقدام کند.",
    icon: <Globe2 size={17} aria-hidden="true" />,
  },
  {
    label: "اپلیکیشن موبایل",
    title: "کسب‌وکارت در دسترس کاربران",
    detail: "اپلیکیشنی متناسب با رفتار کاربران و کاربرد واقعی محصول.",
    icon: <Smartphone size={17} aria-hidden="true" />,
  },
  {
    label: "محصول اولیه MVP",
    title: "قبل از توسعه بزرگ، ایده‌ات را بسنج",
    detail: "نسخه‌ای با امکانات اصلی که به شما برای تصمیم بعدی کمک می‌کند.",
    icon: <Rocket size={17} aria-hidden="true" />,
  },
  {
    label: "نرم‌افزار اختصاصی",
    title: "ابزاری دقیقاً برای شیوه کار شما",
    detail: "راهکاری برای فرایندهایی که ابزارهای آماده جوابشان را نمی‌دهند.",
    icon: <Blocks size={17} aria-hidden="true" />,
  },
];

const problems = [
  {
    id: "01",
    title: "ایده داری، ولی نقطه شروع نه؟",
    text: "وقتی امکانات و اولویت‌ها روشن نیست، پروژه پیش از شروع پیچیده می‌شود.",
    answer: "نیاز واقعی را مشخص می‌کنیم و یک مسیر شروع قابل اجرا می‌چینیم.",
    icon: <Compass size={23} aria-hidden="true" />,
  },
  {
    id: "02",
    title: "توسعه طول کشیده و خروجی مشخص نیست؟",
    text: "وقتی پروژه مرحله‌بندی نشده باشد، تصمیم‌گیری درباره زمان و هزینه سخت می‌شود.",
    answer: "محدوده کار، نقاط بررسی و اقلام تحویل را از ابتدا تعریف می‌کنیم.",
    icon: <TimerReset size={23} aria-hidden="true" />,
  },
  {
    id: "03",
    title: "نرم‌افزار فعلی‌ات جلوی رشدت را گرفته؟",
    text: "ابزارهای پراکنده، تجربه ضعیف کاربر و محدودیت‌های فنی پیشرفت را کند می‌کنند.",
    answer: "راهکار توسعه، بازطراحی یا یکپارچه‌سازی را متناسب با نیاز بررسی می‌کنیم.",
    icon: <Layers3 size={23} aria-hidden="true" />,
  },
];

const offerings = [
  {
    number: "01",
    title: "وب‌سایت و فروشگاه اینترنتی",
    text: "وب‌سایتی که فقط زیبا نباشد؛ مسیر آشنایی، انتخاب و اقدام مشتری را هم ساده کند.",
    detail: "سایت شرکتی، فروشگاه، پنل مدیریت و تجربه ریسپانسیو",
    icon: <Globe2 size={27} aria-hidden="true" />,
  },
  {
    number: "02",
    title: "اپلیکیشن موبایل",
    text: "از جریان کاربری تا توسعه امکانات اصلی، برای محصولی که قرار است هر روز استفاده شود.",
    detail: "تجربه موبایل، حساب کاربری و امکانات اختصاصی",
    icon: <MonitorSmartphone size={27} aria-hidden="true" />,
  },
  {
    number: "03",
    title: "ساخت MVP",
    text: "به‌جای ساخت همه‌چیز، از نسخه‌ای شروع کن که ایده‌ات را قابل آزمودن کند.",
    detail: "امکانات ضروری و نسخه اولیه",
    icon: <Rocket size={25} aria-hidden="true" />,
  },
  {
    number: "04",
    title: "نرم‌افزار و پنل اختصاصی",
    text: "سامانه‌ای هماهنگ با فرایندهای واقعی تیم و کسب‌وکارت.",
    detail: "داشبورد و مدیریت فرایند",
    icon: <Blocks size={25} aria-hidden="true" />,
  },
  {
    number: "05",
    title: "اتصال API و سیستم‌ها",
    text: "سرویس‌های پراکنده را به یک جریان کاری منسجم‌تر وصل کن.",
    detail: "یکپارچه‌سازی و خودکارسازی",
    icon: <Link2 size={25} aria-hidden="true" />,
  },
  {
    number: "06",
    title: "بازطراحی و توسعه محصول",
    text: "از بهبود تجربه کاربری تا افزودن قابلیت‌های تازه به محصول موجود.",
    detail: "بهینه‌سازی و توسعه مرحله‌ای",
    icon: <WandSparkles size={25} aria-hidden="true" />,
  },
  {
    number: "07",
    title: "طراحی رابط و تجربه کاربری",
    text: "پیش از شروع توسعه، مسیرهای کاربر و ظاهر محصول را طراحی و بررسی کن.",
    detail: "طراحی UI/UX، وایرفریم و پروتوتایپ",
    icon: <MousePointer2 size={25} aria-hidden="true" />,
  },
  {
    number: "08",
    title: "بهینه‌سازی و رفع مشکلات فنی",
    text: "مشکلات عملکردی محصول موجود را شناسایی کن و برای رفع آن‌ها برنامه داشته باش.",
    detail: "بررسی فنی، رفع باگ و بهبود سرعت",
    icon: <Gauge size={25} aria-hidden="true" />,
  },
];

const principles = [
  {
    number: "۱",
    title: "اول مسئله را می‌فهمیم",
    text: "قبل از پیشنهاد راهکار، می‌پرسیم چه چیزی باید بهتر شود و برای چه کسی.",
    icon: <Search size={23} aria-hidden="true" />,
  },
  {
    number: "۲",
    title: "به اندازه نیاز می‌سازیم",
    text: "امکانات را با توجه به اولویت‌ها و بودجه تعریف می‌کنیم، نه صرفاً تعداد قابلیت‌ها.",
    icon: <Layers3 size={23} aria-hidden="true" />,
  },
  {
    number: "۳",
    title: "تحویل را روشن می‌کنیم",
    text: "دامنه کار، زمان‌بندی و جزئیات تحویل در پیشنهاد پروژه مشخص می‌شوند.",
    icon: <ShieldCheck size={23} aria-hidden="true" />,
  },
];

const steps = [
  { id: "۰۱", title: "شناخت پروژه", text: "درباره مسئله، مخاطب و نتیجه مورد انتظار صحبت می‌کنیم.", icon: <Search size={23} aria-hidden="true" /> },
  { id: "۰۲", title: "نقشه اجرا", text: "امکانات، محدوده کار، زمان و برآورد هزینه مشخص می‌شود.", icon: <Workflow size={23} aria-hidden="true" /> },
  { id: "۰۳", title: "طراحی و ساخت", text: "بعد از توافق، توسعه و بررسی امکانات به‌صورت مرحله‌ای پیش می‌رود.", icon: <Code2 size={23} aria-hidden="true" /> },
  { id: "۰۴", title: "تحویل و ادامه", text: "خروجی‌های توافق‌شده تحویل داده می‌شوند و ادامه مسیر مشخص می‌شود.", icon: <CheckCircle2 size={23} aria-hidden="true" /> },
];

const projectTypes = [
  {
    label: "فروشگاه آنلاین",
    need: "مشتری باید ساده‌تر خرید کند",
    scope: "معماری صفحات، تجربه خرید، پنل مدیریت و اتصال‌های لازم",
    icon: <Globe2 size={22} aria-hidden="true" />,
  },
  {
    label: "محصول استارتاپی",
    need: "ایده باید به نسخه قابل استفاده برسد",
    scope: "اولویت‌بندی امکانات، طراحی مسیر کاربر و توسعه MVP",
    icon: <Rocket size={22} aria-hidden="true" />,
  },
  {
    label: "سامانه سازمانی",
    need: "فرایندهای پراکنده باید یکپارچه شوند",
    scope: "پنل‌های اختصاصی، دسترسی‌ها و اتصال سیستم‌ها",
    icon: <Blocks size={22} aria-hidden="true" />,
  },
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
  const [activeDirection, setActiveDirection] = useState(0);
  const [userSelected, setUserSelected] = useState(false);

  useEffect(() => {
    if (userSelected || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setActiveDirection((current) => (current + 1) % directions.length);
    }, 5500);
    return () => window.clearInterval(interval);
  }, [userSelected]);

  const selectedDirection = directions[activeDirection];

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
            <span className={styles.eyebrow}><Sparkles size={15} aria-hidden="true" /> توسعه دیجیتال برای استارتاپ‌ها و کسب‌وکارها</span>
            <h1 id="development-title">ایده‌ات را به <span>محصولی واقعی</span> تبدیل کن.</h1>
            <p className={styles.heroLead}>از اولین طرح تا محصولی که کاربر بتواند واقعاً از آن استفاده کند.</p>
            <p className={styles.heroDescription}>
              طراحی سایت، ساخت اپلیکیشن یا توسعه نرم‌افزار اختصاصی؛
              رواج کمک می‌کند نیاز پروژه‌ات روشن شود و برای اجرا، مسیر مشخصی داشته باشی.
            </p>
            <div className={styles.directionPicker}>
              <div className={styles.directionPickerHeading}>
                <span className={styles.directionPickerLabel}>می‌خواهی چه چیزی بسازی؟</span>
                <span className={styles.directionPickerHint}>یکی را انتخاب کن</span>
              </div>
              <div className={styles.directionChoices} role="group" aria-label="انتخاب نوع پروژه">
                {directions.map((item, index) => (
                  <button
                    key={item.label}
                    type="button"
                    aria-pressed={activeDirection === index}
                    className={activeDirection === index ? styles.directionChoiceActive : styles.directionChoice}
                    onClick={() => { setUserSelected(true); setActiveDirection(index); }}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <div className={styles.directionInsight} key={activeDirection} aria-live={userSelected ? "polite" : "off"}>
                <span className={styles.directionInsightIcon}><Sparkles size={17} aria-hidden="true" /></span>
                <div>
                  <strong>{selectedDirection.title}</strong>
                  <p>{selectedDirection.detail}</p>
                </div>
              </div>
            </div>
            <div className={styles.heroActions}>
              <Link href={CONTACT_URL} className={styles.primaryButton}>
                درباره پروژه‌ام صحبت کنیم <ArrowLeft size={19} aria-hidden="true" />
              </Link>
            </div>
            <div className={styles.heroSignals} aria-label="ویژگی‌های همکاری">
              <span><CircleCheck size={15} aria-hidden="true" /> مسیر روشن</span>
              <span><CircleCheck size={15} aria-hidden="true" /> توسعه مرحله‌ای</span>
              <span><CircleCheck size={15} aria-hidden="true" /> محصول متناسب با نیاز</span>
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
            <span className={styles.kicker}>از مسئله شروع می‌کنیم</span>
            <h2 id="problem-heading">چه چیزی جلوی <em>ساخت محصولت</em> را گرفته؟</h2>
            <p>چالش‌های واقعی پروژه‌های دیجیتال فقط به کدنویسی مربوط نیستند. مسیر خوب، با تصمیم‌های درست شروع می‌شود.</p>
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
          <div className={styles.sectionTop}>
            <div className={styles.sectionIntro}>
              <span className={styles.kicker}>خدمات برنامه‌نویسی رواج</span>
              <h2 id="offerings-heading">برای ساخت محصولت، <em>چه نیاز داری؟</em></h2>
              <p>از نسخه اولیه یک ایده تا توسعه محصول موجود، هر پروژه از نیاز واقعی کسب‌وکارت شروع می‌شود.</p>
            </div>
            <Link className={styles.textLink} href={CONTACT_URL}>راهنمایی برای انتخاب خدمت <ArrowUpLeft size={18} aria-hidden="true" /></Link>
          </div>
          <div className={styles.offeringGrid}>
            {offerings.map((item) => (
              <article className={styles.offeringCard} key={item.number}>
                <div className={styles.offeringTop}><span className={styles.offeringIcon}>{item.icon}</span><span className={styles.offeringNumber}>{item.number}</span></div>
                <div className={styles.offeringBody}>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
                <div className={styles.offeringBottom}>
                  <span>{item.detail}</span>
                  <Link href={CONTACT_URL} aria-label={"مشاوره برای " + item.title}><ArrowUpLeft size={19} aria-hidden="true" /></Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.statementSection} aria-labelledby="statement-heading">
          <div className={styles.statementContent}>
            <span className={styles.kicker}>تفاوت در شیوه اجراست</span>
            <h2 id="statement-heading">فقط کد نمی‌نویسیم؛ <em>برای نتیجه‌اش فکر می‌کنیم.</em></h2>
            <p>محصول خوب باید به مسئله مشخصی پاسخ بدهد، استفاده از آن ساده باشد و امکان توسعه آینده‌اش بررسی شده باشد.</p>
            <Link href={CONTACT_URL}>درباره ایده‌ات گفت‌وگو کنیم <ArrowLeft size={18} aria-hidden="true" /></Link>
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
            <p>هر مرحله روشن است؛ جزئیات زمان و هزینه بر اساس نیاز همان پروژه مشخص می‌شوند.</p>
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

        <section className={styles.projectsSection} aria-labelledby="projects-heading">
          <div className={styles.sectionTop}>
            <div className={styles.sectionIntro}>
              <span className={styles.kicker}>از نیاز تا راهکار</span>
              <h2 id="projects-heading">چه نوع پروژه‌ای <em>می‌توانیم بسازیم؟</em></h2>
              <p>سه مسیر متداول برای ساخت محصولات دیجیتال را بشناس و ببین نیازت به کدام نزدیک‌تر است.</p>
            </div>
            <Link className={styles.textLink} href={CONTACT_URL}>پروژه من را بررسی کنید <ArrowLeft size={18} aria-hidden="true" /></Link>
          </div>
          <div className={styles.projectGrid}>
            {projectTypes.map((item) => (
              <article key={item.label} className={styles.projectCard}>
                <div className={styles.projectTop}><span>{item.icon}</span><span>مسیر پیشنهادی</span></div>
                <h3>{item.label}</h3>
                <p>{item.need}</p>
                <div className={styles.projectScope}><span>محدوده قابل بررسی</span><strong>{item.scope}</strong></div>
              </article>
            ))}
          </div>
          <div className={styles.realWorkNote}>
            <Folders size={20} aria-hidden="true" />
            <span>نمونه‌کارهای قابل نمایش پس از تأیید صاحبان پروژه در همین بخش قرار می‌گیرند.</span>
          </div>
        </section>

        <section className={styles.feedbackSection} aria-labelledby="feedback-heading">
          <div className={styles.feedbackIntro}>
            <span className={styles.kicker}>اعتماد از تجربه واقعی می‌آید</span>
            <h2 id="feedback-heading">نظر مشتری، وقتی ارزش دارد که <em>واقعی باشد.</em></h2>
            <p>تجربه‌های واقعی مشتریان بعد از تأیید و اجازه انتشار در این بخش نمایش داده می‌شوند.</p>
          </div>
          <div className={styles.feedbackAction}>
            <MessageCircle size={26} aria-hidden="true" />
            <strong>سؤالی درباره نحوه همکاری داری؟</strong>
            <p>برای آشنایی با شرایط و مراحل، مستقیم با ما صحبت کن.</p>
            <Link href={CONTACT_URL}>درخواست مشاوره <ArrowLeft size={17} aria-hidden="true" /></Link>
          </div>
        </section>

        <section className={styles.faqSection} id="development-questions" aria-labelledby="faq-heading">
          <div className={styles.sectionIntro}>
            <span className={styles.kicker}>سؤال‌های متداول</span>
            <h2 id="faq-heading">قبل از شروع، <em>این‌ها را بدان</em></h2>
            <p>پاسخ کوتاه به سؤال‌هایی که معمولاً پیش از سفارش برنامه‌نویسی مطرح می‌شوند.</p>
          </div>
          <div className={styles.faqGrid}>
            {faqs.map((item) => (
              <details className={styles.faqItem} key={item.question}>
                <summary><span>{item.question}</span><span className={styles.faqToggle} aria-hidden="true">+</span></summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.finalCta} aria-labelledby="cta-heading">
          <div className={styles.finalDecoration} aria-hidden="true"><Code2 size={30} /></div>
          <div>
            <span>شروع یک همکاری تازه</span>
            <h2 id="cta-heading">ایده‌ات را به قدم بعدی برسان.</h2>
            <p>درباره محصولی که در ذهن داری بگو؛ با هم مسیر مناسب ساختنش را بررسی می‌کنیم.</p>
          </div>
          <Link href={CONTACT_URL}>درباره پروژه‌ام صحبت کنیم <ArrowLeft size={19} aria-hidden="true" /></Link>
        </section>
      </div>
    </main>
  );
}
