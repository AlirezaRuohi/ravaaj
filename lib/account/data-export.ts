import { prisma } from "@/lib/db/prisma";
import {
  getMakerFollowNotificationPreferences,
  normalizeAccountPreferences,
} from "@/lib/account/preferences";

const RAWAG_ORIGIN = "https://rawag.ir";
const RAWAG_LOGO_URL = `${RAWAG_ORIGIN}/icons/ravaj.svg`;

type ExportBundle = {
  fileName: string;
  bytes: Buffer;
};

type ReportEntity = {
  title: string;
  slug: string;
  category?: string | null;
  status?: string | null;
  lifecycleStatus?: string | null;
  createdAt?: string | null;
};

type ReportFollow = {
  displayName: string;
  slug: string;
  followedAt?: string | null;
};

type ReportSavedItem = {
  title?: string | null;
  slug: string;
  entityLabel: string;
  savedAt?: string | null;
  href?: string | null;
};

type ReportPayment = {
  title: string;
  amount: number;
  currency: string;
  status: string;
  orderCode: string;
  createdAt?: string | null;
};

type ReportActivity = {
  title: string;
  body?: string | null;
  label?: string | null;
  type: string;
  createdAt?: string | null;
  targetHref?: string | null;
};

type ReportData = {
  generatedAt: string;
  summary: {
    savedItems: number;
    follows: number;
    needs: number;
    products: number;
    campaigns: number;
    payments: number;
    activity: number;
  };
  account: {
    name?: string | null;
    username?: string | null;
    email?: string | null;
    phone?: string | null;
    city?: string | null;
    createdAt?: string | null;
  };
  products: ReportEntity[];
  needs: ReportEntity[];
  campaigns: ReportEntity[];
  follows: ReportFollow[];
  savedItems: ReportSavedItem[];
  payments: ReportPayment[];
  activity: ReportActivity[];
};

function iso(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

function asJsonSafe(value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(asJsonSafe);
  if (typeof value === "object") {
    if ("toJSON" in value && typeof (value as { toJSON?: unknown }).toJSON === "function") {
      return asJsonSafe((value as { toJSON: () => unknown }).toJSON());
    }
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, asJsonSafe(item)]),
    );
  }
  return value;
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatFaDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(date);
}

function formatAmount(value: number | null | undefined, currency = "IRT") {
  if (typeof value !== "number") return "—";
  return `${new Intl.NumberFormat("fa-IR").format(value)} ${currency === "IRT" ? "تومان" : escapeHtml(currency)}`;
}

function renderEmpty() {
  return '<p class="empty">موردی برای نمایش وجود ندارد.</p>';
}

function renderRows(
  rows: Array<{ title: string; subtitle?: string | null; meta?: string | null; href?: string | null }>,
) {
  if (!rows.length) return renderEmpty();
  return `<div class="rows">${rows
    .map((row) => {
      const title = escapeHtml(row.title);
      const subtitle = row.subtitle ? `<p>${escapeHtml(row.subtitle)}</p>` : "";
      const meta = row.meta ? `<small>${escapeHtml(row.meta)}</small>` : "";
      const titleMarkup = row.href
        ? `<a href="${escapeHtml(row.href)}" target="_blank" rel="noreferrer">${title}</a>`
        : title;
      return `<article class="row"><div><strong>${titleMarkup}</strong>${subtitle}</div>${meta}</article>`;
    })
    .join("")}</div>`;
}

function reportHtml(value: unknown) {
  const data = value as ReportData;
  const account = data.account;
  const counts = data.summary;
  const generatedAt = data.generatedAt;
  const products = data.products.map((item) => ({
    title: item.title,
    subtitle: [item.category, item.status].filter(Boolean).join(" • "),
    meta: item.createdAt ? formatFaDate(item.createdAt) : null,
    href: `${RAWAG_ORIGIN}/products/${encodeURIComponent(item.slug)}`,
  }));
  const needs = data.needs.map((item) => ({
    title: item.title,
    subtitle: [item.category, item.status].filter(Boolean).join(" • "),
    meta: item.createdAt ? formatFaDate(item.createdAt) : null,
    href: `${RAWAG_ORIGIN}/needs/${encodeURIComponent(item.slug)}`,
  }));
  const campaigns = data.campaigns.map((item) => ({
    title: item.title,
    subtitle: [item.lifecycleStatus, item.status].filter(Boolean).join(" • "),
    meta: item.createdAt ? formatFaDate(item.createdAt) : null,
    href: `${RAWAG_ORIGIN}/hamrahi/${encodeURIComponent(item.slug)}`,
  }));
  const follows = data.follows.map((item) => ({
    title: item.displayName,
    subtitle: `@${item.slug}`,
    meta: item.followedAt ? formatFaDate(item.followedAt) : null,
    href: `${RAWAG_ORIGIN}/makers/${encodeURIComponent(item.slug)}`,
  }));
  const saved = data.savedItems.map((item) => ({
    title: item.title || item.slug,
    subtitle: item.entityLabel,
    meta: item.savedAt ? formatFaDate(item.savedAt) : null,
    href: item.href,
  }));
  const payments = data.payments.map((item) => ({
    title: item.title,
    subtitle: `${formatAmount(item.amount, item.currency)} • ${item.status}`,
    meta: `${item.orderCode} • ${formatFaDate(item.createdAt)}`,
  }));
  const activity = data.activity.slice(0, 150).map((item) => ({
    title: item.title,
    subtitle: item.body || item.label || item.type,
    meta: formatFaDate(item.createdAt),
    href: item.targetHref ? `${RAWAG_ORIGIN}${item.targetHref.startsWith("/") ? item.targetHref : `/${item.targetHref}`}` : null,
  }));

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>گزارش داده‌های من در رواج</title>
<style>
:root{color-scheme:light;--violet:#6d28d9;--violet2:#8b5cf6;--ink:#15121d;--muted:#667085;--line:#ebe7f4;--soft:#f7f3ff;--green:#0f9f6e;--amber:#d98b0b}*{box-sizing:border-box}body{margin:0;background:linear-gradient(180deg,#f8f5ff 0,#fff 34%,#fafafa 100%);font-family:Tahoma,"Segoe UI",sans-serif;color:var(--ink);line-height:1.85}.page{max-width:1120px;margin:auto;padding:34px 20px 70px}.hero{position:relative;overflow:hidden;border-radius:34px;background:linear-gradient(135deg,#4c1d95,#6d28d9 55%,#8b5cf6);color:#fff;padding:30px;box-shadow:0 28px 80px rgba(76,29,149,.22)}.hero:after{content:"";position:absolute;left:-90px;top:-100px;width:300px;height:300px;border-radius:50%;background:rgba(255,255,255,.10)}.brand{display:flex;align-items:center;gap:14px;position:relative;z-index:1}.logo{width:58px;height:58px;object-fit:contain;border-radius:18px;background:#fff;padding:4px}.wordmark{font-size:27px;font-weight:900}.eyebrow{font-size:12px;font-weight:800;opacity:.78}.hero h1{position:relative;z-index:1;margin:24px 0 8px;font-size:34px;line-height:1.45}.hero p{position:relative;z-index:1;margin:0;max-width:760px;color:rgba(255,255,255,.82);font-size:14px}.stamp{position:relative;z-index:1;margin-top:20px;display:inline-flex;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.1);padding:8px 13px;border-radius:999px;font-size:12px;font-weight:800}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:18px 0}.metric{border:1px solid var(--line);background:#fff;border-radius:22px;padding:18px;box-shadow:0 12px 34px rgba(43,31,93,.05)}.metric strong{display:block;font-size:24px;color:var(--violet)}.metric span{font-size:12px;font-weight:800;color:var(--muted)}.section{margin-top:16px;border:1px solid var(--line);background:rgba(255,255,255,.94);border-radius:28px;padding:22px;box-shadow:0 14px 42px rgba(43,31,93,.045);break-inside:avoid}.section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}.section h2{margin:0;font-size:19px}.pill{display:inline-flex;border-radius:999px;background:var(--soft);color:var(--violet);font-size:11px;font-weight:900;padding:5px 10px}.profile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.field{background:#faf9fc;border:1px solid #f0edf6;border-radius:18px;padding:13px}.field small{display:block;color:var(--muted);font-size:10px;font-weight:800}.field strong{display:block;margin-top:3px;font-size:13px;overflow-wrap:anywhere}.rows{display:grid;gap:8px}.row{display:flex;align-items:center;justify-content:space-between;gap:18px;border:1px solid #f0edf6;background:#fcfbfe;border-radius:18px;padding:12px 14px}.row strong{font-size:13px}.row strong a{color:var(--violet);text-decoration:none}.row p{margin:2px 0 0;color:var(--muted);font-size:11px;font-weight:700}.row small{flex:0 0 auto;color:#8b8496;font-size:10px;font-weight:700}.empty{margin:0;color:#8b8496;font-size:12px;font-weight:700}.privacy{margin-top:18px;border-radius:24px;border:1px solid #d7f2e7;background:#f3fdf8;padding:18px;color:#176b50}.privacy strong{display:block;margin-bottom:5px}.privacy p{margin:0;font-size:12px}.footer{text-align:center;color:#8b8496;font-size:11px;margin-top:24px}.footer a{color:var(--violet);font-weight:900;text-decoration:none}@media(max-width:760px){.hero{padding:23px}.hero h1{font-size:27px}.summary{grid-template-columns:repeat(2,1fr)}.profile{grid-template-columns:1fr}.row{align-items:flex-start;flex-direction:column;gap:4px}}@media print{body{background:#fff}.page{padding:0}.hero,.metric,.section{box-shadow:none}.section{break-inside:avoid}.hero{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style>
</head>
<body><main class="page">
<section class="hero">
  <div class="brand"><img class="logo" src="${RAWAG_LOGO_URL}" alt="لوگوی رواج" /><div><div class="wordmark">رواج</div><div class="eyebrow">نسخه شخصی داده‌های حساب</div></div></div>
  <h1>گزارش داده‌های من</h1>
  <p>این گزارش برای خودت ساخته شده و شامل داده‌های قابل‌ارائه حساب است. اطلاعات امنیتی داخلی، پرچم‌های ریسک، رمزها، توکن‌ها و جزئیات فنی درگاه پرداخت عمداً در آن قرار نگرفته‌اند.</p>
  <span class="stamp">ساخته‌شده در ${escapeHtml(formatFaDate(generatedAt))}</span>
</section>
<section class="summary">
  <div class="metric"><strong>${counts.products.toLocaleString("fa-IR")}</strong><span>محصول</span></div>
  <div class="metric"><strong>${counts.needs.toLocaleString("fa-IR")}</strong><span>نیاز</span></div>
  <div class="metric"><strong>${counts.campaigns.toLocaleString("fa-IR")}</strong><span>همراهی</span></div>
  <div class="metric"><strong>${counts.payments.toLocaleString("fa-IR")}</strong><span>پرداخت</span></div>
</section>
<section class="section"><div class="section-head"><h2>اطلاعات حساب</h2><span class="pill">حساب من</span></div><div class="profile">
  <div class="field"><small>نام</small><strong>${escapeHtml(account.name || "—")}</strong></div>
  <div class="field"><small>نام کاربری</small><strong>${escapeHtml(account.username || "—")}</strong></div>
  <div class="field"><small>ایمیل</small><strong dir="ltr">${escapeHtml(account.email || "—")}</strong></div>
  <div class="field"><small>شماره تماس</small><strong dir="ltr">${escapeHtml(account.phone || "—")}</strong></div>
  <div class="field"><small>شهر</small><strong>${escapeHtml(account.city || "—")}</strong></div>
  <div class="field"><small>عضویت از</small><strong>${escapeHtml(formatFaDate(account.createdAt))}</strong></div>
</div></section>
<section class="section"><div class="section-head"><h2>ذخیره‌ها</h2><span class="pill">${saved.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(saved)}</section>
<section class="section"><div class="section-head"><h2>Makerهای دنبال‌شده</h2><span class="pill">${follows.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(follows)}</section>
<section class="section"><div class="section-head"><h2>محصولات</h2><span class="pill">${products.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(products)}</section>
<section class="section"><div class="section-head"><h2>نیازهای ثبت‌شده</h2><span class="pill">${needs.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(needs)}</section>
<section class="section"><div class="section-head"><h2>همراهی‌ها</h2><span class="pill">${campaigns.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(campaigns)}</section>
<section class="section"><div class="section-head"><h2>پرداخت‌ها</h2><span class="pill">${payments.length.toLocaleString("fa-IR")} مورد</span></div>${renderRows(payments)}</section>
<section class="section"><div class="section-head"><h2>فعالیت قابل‌ارائه</h2><span class="pill">${data.activity.length.toLocaleString("fa-IR")} رویداد</span></div>${renderRows(activity)}${data.activity.length > activity.length ? `<p class="empty" style="margin-top:10px">برای مشاهده تمام ${data.activity.length.toLocaleString("fa-IR")} رویداد، فایل rawag-data.json را باز کن.</p>` : ""}</section>
<section class="privacy"><strong>حریم خصوصی در این خروجی</strong><p>فیلدهای داخلی امنیت، risk flags، credentialها، password history، tokenها، metadata فنی درگاه، event payloadها و داده‌های خصوصی سایر کاربران در این آرشیو صادر نشده‌اند.</p></section>
<p class="footer">این فایل توسط <a href="${RAWAG_ORIGIN}">رواج</a> برای صاحب حساب تولید شده است.</p>
</main></body></html>`;
}

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date: Date) {
  const year = Math.max(1980, date.getFullYear());
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = (year - 1980) << 9 | (date.getMonth() + 1) << 5 | date.getDate();
  return { time, day };
}

function zipStored(files: Array<{ name: string; data: Buffer }>, date = new Date()) {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  const { time, day } = dosDateTime(date);

  for (const file of files) {
    const name = Buffer.from(file.name, "utf8");
    const data = file.data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(day, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    chunks.push(local, name, data);

    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(20, 6);
    header.writeUInt16LE(0x0800, 8);
    header.writeUInt16LE(0, 10);
    header.writeUInt16LE(time, 12);
    header.writeUInt16LE(day, 14);
    header.writeUInt32LE(crc, 16);
    header.writeUInt32LE(data.length, 20);
    header.writeUInt32LE(data.length, 24);
    header.writeUInt16LE(name.length, 28);
    header.writeUInt16LE(0, 30);
    header.writeUInt16LE(0, 32);
    header.writeUInt16LE(0, 34);
    header.writeUInt16LE(0, 36);
    header.writeUInt32LE(0, 38);
    header.writeUInt32LE(offset, 42);
    central.push(header, name);
    offset += local.length + name.length + data.length;
  }

  const centralOffset = offset;
  const centralSize = central.reduce((sum, item) => sum + item.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(centralOffset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, ...central, end]);
}

function entityLabel(type: string) {
  if (type === "product") return "محصول";
  if (type === "need") return "نیاز";
  if (type === "campaign") return "همراهی";
  return type;
}

function entityHref(type: string, slug: string) {
  const prefix = type === "product" ? "/products/" : type === "need" ? "/needs/" : type === "campaign" ? "/hamrahi/" : "/";
  return `${RAWAG_ORIGIN}${prefix}${encodeURIComponent(slug)}`;
}

export async function buildUserDataExport(userId: string): Promise<ExportBundle | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      phone: true,
      email: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      name: true,
      username: true,
      role: true,
      status: true,
      profileCompleted: true,
      city: true,
      address: true,
      postalCode: true,
      bio: true,
      avatar: true,
      notificationSettings: true,
      dashboardShortcuts: true,
      referralCode: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
      savedAddress: {
        select: {
          label: true,
          recipientName: true,
          recipientPhone: true,
          province: true,
          city: true,
          address: true,
          postalCode: true,
          isDefault: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      publicProfile: {
        select: {
          displayName: true,
          avatarRef: true,
          headline: true,
          bio: true,
          publicCity: true,
          websiteUrl: true,
          portfolioUrl: true,
          socialLinks: true,
          visibility: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      workspaceMemberships: {
        where: { status: "active" },
        select: {
          role: true,
          joinedAt: true,
          workspace: {
            select: {
              type: true,
              displayName: true,
              slug: true,
              avatar: true,
              bio: true,
              websiteUrl: true,
              status: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });
  if (!user) return null;

  const [interactions, follows, products, needs, campaigns, payments, notifications, wallet] = await Promise.all([
    prisma.entityInteraction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { entityType: true, slug: true, type: true, createdAt: true },
    }),
    prisma.workspaceFollower.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        workspaceId: true,
        createdAt: true,
        workspace: { select: { displayName: true, slug: true, avatar: true, bio: true, websiteUrl: true } },
      },
    }),
    prisma.product.findMany({
      where: { OR: [{ creatorId: userId }, { createdByUserId: userId }] },
      orderBy: { createdAt: "desc" },
      select: {
        slug: true, title: true, tagline: true, description: true, category: true, kind: true, stage: true,
        status: true, priceType: true, priceLabel: true, priceAmount: true, priceNote: true, website: true,
        demoUrl: true, videoUrl: true, coverImage: true, gallery: true, tags: true, contact: true,
        viewCount: true, reactionCount: true, saveCount: true, followCount: true, creatorName: true,
        publishedAt: true, createdAt: true, updatedAt: true,
        ownerWorkspace: { select: { displayName: true, slug: true } },
      },
    }),
    prisma.need.findMany({
      where: { OR: [{ authorUserId: userId }, { createdByUserId: userId }] },
      orderBy: { createdAt: "desc" },
      select: {
        slug: true, title: true, description: true, category: true, audience: true, currentSolution: true,
        status: true, contentKind: true, stage: true, problem: true, solution: true, demoUrl: true,
        readinessScore: true, wantsCount: true, testersCount: true, willingToPayCount: true,
        followerCount: true, commentCount: true, collectedAmount: true, publishedAt: true, createdAt: true,
        updatedAt: true, ownerWorkspace: { select: { displayName: true, slug: true } },
      },
    }),
    prisma.campaign.findMany({
      where: { OR: [{ creatorId: userId }, { createdByUserId: userId }] },
      orderBy: { createdAt: "desc" },
      select: {
        slug: true, title: true, summary: true, description: true, type: true, status: true,
        lifecycleStatus: true, fundingModel: true, fundStatus: true, endAt: true, scheduledPublishAt: true,
        endedAt: true, failedAt: true, targetAmount: true, currentAmount: true, supporterCount: true,
        platformFeeBps: true, platformFeeAmount: true, creatorNetAmount: true, paymentEnabled: true,
        refundPolicy: true, deliveryDate: true, rewards: true, milestones: true, publishedAt: true,
        createdAt: true, updatedAt: true,
        ownerWorkspace: { select: { displayName: true, slug: true } },
        product: { select: { title: true, slug: true } },
        need: { select: { title: true, slug: true } },
        updates: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, body: true, publishedAt: true, updatedAt: true, createdAt: true } },
      },
    }),
    prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        orderCode: true, title: true, description: true, amount: true, currency: true, status: true,
        method: true, purpose: true, verifiedAt: true, failedAt: true, refundedAt: true, refundReason: true,
        createdAt: true, updatedAt: true,
        campaign: { select: { title: true, slug: true } },
        need: { select: { title: true, slug: true } },
        campaignOrder: {
          select: {
            rewardTitle: true, rewardDescription: true, rewardKind: true, rewardAmount: true,
            fulfillmentStatus: true, privacyMode: true, hideAmount: true, recipientName: true,
            recipientPhone: true, shippingProvince: true, shippingCity: true, shippingAddress: true,
            postalCode: true, trackingCode: true, carrier: true, fulfilledAt: true,
          },
        },
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { type: true, actorName: true, title: true, body: true, entityType: true, entitySlug: true, targetHref: true, read: true, createdAt: true },
    }),
    prisma.walletAccount.findUnique({
      where: { userId },
      select: {
        cashBalance: true, bonusBalance: true, reservedCash: true, reservedBonus: true, createdAt: true, updatedAt: true,
        transactions: {
          orderBy: { createdAt: "desc" },
          select: { type: true, bucket: true, direction: true, amount: true, status: true, cashBalanceAfter: true, bonusBalanceAfter: true, description: true, createdAt: true },
        },
      },
    }),
  ]);

  const interactionSlugs = {
    product: [...new Set(interactions.filter((item) => item.entityType === "product").map((item) => item.slug))],
    need: [...new Set(interactions.filter((item) => item.entityType === "need").map((item) => item.slug))],
    campaign: [...new Set(interactions.filter((item) => item.entityType === "campaign").map((item) => item.slug))],
  };
  const [interactionProducts, interactionNeeds, interactionCampaigns] = await Promise.all([
    interactionSlugs.product.length ? prisma.product.findMany({ where: { slug: { in: interactionSlugs.product } }, select: { slug: true, title: true } }) : [],
    interactionSlugs.need.length ? prisma.need.findMany({ where: { slug: { in: interactionSlugs.need } }, select: { slug: true, title: true } }) : [],
    interactionSlugs.campaign.length ? prisma.campaign.findMany({ where: { slug: { in: interactionSlugs.campaign } }, select: { slug: true, title: true } }) : [],
  ]);
  const titles = new Map<string, string>();
  for (const item of interactionProducts) titles.set(`product:${item.slug}`, item.title);
  for (const item of interactionNeeds) titles.set(`need:${item.slug}`, item.title);
  for (const item of interactionCampaigns) titles.set(`campaign:${item.slug}`, item.title);

  const normalizedFollows = follows.map((follow) => ({
    displayName: follow.workspace.displayName,
    slug: follow.workspace.slug,
    avatar: follow.workspace.avatar,
    bio: follow.workspace.bio,
    websiteUrl: follow.workspace.websiteUrl,
    followedAt: iso(follow.createdAt),
    notificationPreferences: getMakerFollowNotificationPreferences(user.notificationSettings, follow.workspaceId),
  }));

  const normalizedInteractions = interactions.map((item) => ({
    entityType: item.entityType,
    entityLabel: entityLabel(item.entityType),
    slug: item.slug,
    title: titles.get(`${item.entityType}:${item.slug}`) ?? item.slug,
    type: item.type,
    createdAt: iso(item.createdAt),
    href: entityHref(item.entityType, item.slug),
  }));
  const savedItems = normalizedInteractions
    .filter((item) => item.type === "save")
    .map((item) => ({ ...item, savedAt: item.createdAt }));

  const notificationActivity = notifications.map((item) => ({
    source: "notification",
    type: item.type,
    title: item.title,
    body: item.body,
    actorName: item.actorName,
    entityType: item.entityType,
    entitySlug: item.entitySlug,
    targetHref: item.targetHref,
    read: item.read,
    createdAt: iso(item.createdAt),
  }));
  const interactionActivity = normalizedInteractions.map((item) => ({
    source: "interaction",
    type: item.type,
    title: item.title,
    body: null,
    label: `${item.entityLabel} • ${item.type}`,
    entityType: item.entityType,
    entitySlug: item.slug,
    targetHref: new URL(item.href).pathname,
    read: true,
    createdAt: item.createdAt,
  }));
  const activity = [...notificationActivity, ...interactionActivity].sort((left, right) =>
    String(right.createdAt).localeCompare(String(left.createdAt)),
  );

  const generatedAt = new Date();
  const exportData = asJsonSafe({
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    service: { name: "رواج", origin: RAWAG_ORIGIN, logo: RAWAG_LOGO_URL },
    privacy: {
      scope: "user-facing-data",
      excluded: [
        "risk flags and moderation internals",
        "password credentials and password history",
        "verification/reset tokens and security secrets",
        "payment gateway references, provider events and raw metadata",
        "private data belonging to other users",
      ],
    },
    summary: {
      savedItems: savedItems.length,
      follows: normalizedFollows.length,
      needs: needs.length,
      products: products.length,
      campaigns: campaigns.length,
      payments: payments.length,
      activity: activity.length,
    },
    account: {
      id: user.id,
      phone: user.phone,
      email: user.email,
      phoneVerifiedAt: iso(user.phoneVerifiedAt),
      emailVerifiedAt: iso(user.emailVerifiedAt),
      name: user.name,
      username: user.username,
      role: user.role,
      status: user.status,
      profileCompleted: user.profileCompleted,
      city: user.city,
      address: user.address,
      postalCode: user.postalCode,
      bio: user.bio,
      avatar: user.avatar,
      referralCode: user.referralCode,
      lastLoginAt: iso(user.lastLoginAt),
      createdAt: iso(user.createdAt),
      updatedAt: iso(user.updatedAt),
      savedAddress: user.savedAddress,
      publicProfile: user.publicProfile,
      workspaces: user.workspaceMemberships.map((membership) => ({
        ...membership.workspace,
        membershipRole: membership.role,
        joinedAt: iso(membership.joinedAt),
      })),
    },
    settings: {
      notifications: normalizeAccountPreferences(user.notificationSettings),
      makerFollowNotifications: normalizedFollows.map((follow) => ({ slug: follow.slug, preferences: follow.notificationPreferences })),
      dashboardShortcuts: user.dashboardShortcuts,
    },
    savedItems,
    follows: normalizedFollows,
    needs,
    products,
    campaigns,
    payments,
    wallet,
    interactions: normalizedInteractions,
    activity,
  });

  const json = JSON.stringify(exportData, null, 2);
  const html = reportHtml(exportData);
  const readme = `رواج — نسخه داده‌های حساب\n\nاین آرشیو در ${generatedAt.toISOString()} برای صاحب حساب ساخته شده است.\n\nفایل‌ها:\n- rawag-data.json: داده ساختاریافته و کامل قابل‌ارائه\n- report.html: گزارش خوانا و برندشده برای مرور در مرورگر یا چاپ\n\nبرای امنیت و حریم خصوصی، risk flags، credentialها، رمزها، تاریخچه رمز، tokenها، metadata و eventهای فنی درگاه و اطلاعات خصوصی سایر کاربران عمداً صادر نشده‌اند.\n\nوب‌سایت: ${RAWAG_ORIGIN}\n`;
  const bytes = zipStored([
    { name: "rawag-data.json", data: Buffer.from(json, "utf8") },
    { name: "report.html", data: Buffer.from(html, "utf8") },
    { name: "README.txt", data: Buffer.from(readme, "utf8") },
  ], generatedAt);

  return {
    fileName: `rawag-data-${generatedAt.toISOString().slice(0, 10)}.zip`,
    bytes,
  };
}
