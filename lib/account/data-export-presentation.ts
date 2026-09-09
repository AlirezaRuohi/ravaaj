const RAWAG_ORIGIN = "https://rawag.ir";
const RAWAG_LOGO_URL = `${RAWAG_ORIGIN}/icons/ravaj.svg`;

type ExportBundle = {
  fileName: string;
  bytes: Buffer;
};

type ExportEntity = {
  title?: string | null;
  slug?: string | null;
  category?: string | null;
  status?: string | null;
  lifecycleStatus?: string | null;
  createdAt?: string | null;
};

type ExportFollow = {
  displayName?: string | null;
  slug?: string | null;
  followedAt?: string | null;
};

type ExportSavedItem = {
  title?: string | null;
  slug?: string | null;
  entityLabel?: string | null;
  savedAt?: string | null;
  href?: string | null;
};

type ExportPayment = {
  title?: string | null;
  amount?: number | null;
  currency?: string | null;
  status?: string | null;
  orderCode?: string | null;
  createdAt?: string | null;
};

type ExportActivity = {
  title?: string | null;
  body?: string | null;
  label?: string | null;
  type?: string | null;
  createdAt?: string | null;
  targetHref?: string | null;
};

type ExportData = {
  generatedAt?: string | null;
  summary?: {
    savedItems?: number;
    follows?: number;
    needs?: number;
    products?: number;
    campaigns?: number;
    payments?: number;
    activity?: number;
  };
  account?: {
    name?: string | null;
    username?: string | null;
    email?: string | null;
    phone?: string | null;
    city?: string | null;
    createdAt?: string | null;
  };
  products?: ExportEntity[];
  needs?: ExportEntity[];
  campaigns?: ExportEntity[];
  follows?: ExportFollow[];
  savedItems?: ExportSavedItem[];
  payments?: ExportPayment[];
  activity?: ExportActivity[];
};

type ZipEntry = {
  name: string;
  data: Buffer;
};

const FALLBACK_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="34" fill="#6d28d9"/><circle cx="64" cy="64" r="42" fill="#fff" fill-opacity=".12"/><text x="64" y="79" text-anchor="middle" font-size="56" font-family="Tahoma,Arial,sans-serif" font-weight="900" fill="#fff">ر</text></svg>`;
const FALLBACK_LOGO_DATA_URI = `data:image/svg+xml;base64,${Buffer.from(FALLBACK_LOGO_SVG, "utf8").toString("base64")}`;

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function faNumber(value: number | null | undefined) {
  return new Intl.NumberFormat("fa-IR").format(value ?? 0);
}

function faDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(date);
}

function amount(value: number | null | undefined, currency?: string | null) {
  if (typeof value !== "number") return "—";
  const unit = currency === "IRT" || !currency ? "تومان" : currency;
  return `${faNumber(value)} ${escapeHtml(unit)}`;
}

async function resolveLogoDataUri() {
  try {
    const response = await fetch(RAWAG_LOGO_URL, { cache: "force-cache" });
    if (!response.ok) return FALLBACK_LOGO_DATA_URI;
    const contentType = response.headers.get("content-type")?.split(";")[0] || "image/svg+xml";
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length) return FALLBACK_LOGO_DATA_URI;
    return `data:${contentType};base64,${bytes.toString("base64")}`;
  } catch {
    return FALLBACK_LOGO_DATA_URI;
  }
}

function rowList(
  rows: Array<{ title: string; detail?: string | null; meta?: string | null; href?: string | null }>,
) {
  if (!rows.length) return '<p class="empty">موردی ثبت نشده است.</p>';
  return `<div class="list">${rows
    .map((row) => {
      const title = row.href
        ? `<a href="${escapeHtml(row.href)}" target="_blank" rel="noreferrer">${escapeHtml(row.title)}</a>`
        : escapeHtml(row.title);
      return `<article class="item"><div class="item-main"><strong>${title}</strong>${row.detail ? `<span>${escapeHtml(row.detail)}</span>` : ""}</div>${row.meta ? `<time>${escapeHtml(row.meta)}</time>` : ""}</article>`;
    })
    .join("")}</div>`;
}

function section(title: string, count: number, content: string) {
  return `<section class="section"><div class="section-title"><h2>${escapeHtml(title)}</h2><span>${faNumber(count)} مورد</span></div>${content}</section>`;
}

function reportHtml(data: ExportData, logoDataUri: string) {
  const summary = data.summary ?? {};
  const account = data.account ?? {};
  const products = data.products ?? [];
  const needs = data.needs ?? [];
  const campaigns = data.campaigns ?? [];
  const follows = data.follows ?? [];
  const savedItems = data.savedItems ?? [];
  const payments = data.payments ?? [];
  const activity = (data.activity ?? []).slice(0, 100);

  const productRows = products.map((item) => ({
    title: item.title || item.slug || "محصول",
    detail: [item.category, item.status].filter(Boolean).join(" · "),
    meta: faDate(item.createdAt),
    href: item.slug ? `${RAWAG_ORIGIN}/products/${encodeURIComponent(item.slug)}` : null,
  }));
  const needRows = needs.map((item) => ({
    title: item.title || item.slug || "نیاز",
    detail: [item.category, item.status].filter(Boolean).join(" · "),
    meta: faDate(item.createdAt),
    href: item.slug ? `${RAWAG_ORIGIN}/needs/${encodeURIComponent(item.slug)}` : null,
  }));
  const campaignRows = campaigns.map((item) => ({
    title: item.title || item.slug || "همراهی",
    detail: [item.lifecycleStatus, item.status].filter(Boolean).join(" · "),
    meta: faDate(item.createdAt),
    href: item.slug ? `${RAWAG_ORIGIN}/hamrahi/${encodeURIComponent(item.slug)}` : null,
  }));
  const followRows = follows.map((item) => ({
    title: item.displayName || item.slug || "حساب دنبال‌شده",
    detail: item.slug ? `@${item.slug}` : null,
    meta: faDate(item.followedAt),
    href: item.slug ? `${RAWAG_ORIGIN}/makers/${encodeURIComponent(item.slug)}` : null,
  }));
  const savedRows = savedItems.map((item) => ({
    title: item.title || item.slug || "ذخیره",
    detail: item.entityLabel || null,
    meta: faDate(item.savedAt),
    href: item.href || null,
  }));
  const paymentRows = payments.map((item) => ({
    title: item.title || "پرداخت",
    detail: [amount(item.amount, item.currency), item.status].filter(Boolean).join(" · "),
    meta: [item.orderCode, faDate(item.createdAt)].filter(Boolean).join(" · "),
  }));
  const activityRows = activity.map((item) => ({
    title: item.title || "فعالیت",
    detail: item.body || item.label || item.type || null,
    meta: faDate(item.createdAt),
    href: item.targetHref
      ? `${RAWAG_ORIGIN}${item.targetHref.startsWith("/") ? item.targetHref : `/${item.targetHref}`}`
      : null,
  }));

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>داده‌های من | رواج</title>
<style>
:root{color-scheme:light;--brand:#6d28d9;--brand2:#8b5cf6;--ink:#17131f;--muted:#706b79;--line:#eee9f6;--soft:#faf8fd;--green:#177a5b}*{box-sizing:border-box}body{margin:0;background:linear-gradient(180deg,#f8f5ff 0,#fff 32%,#fbfbfc 100%);color:var(--ink);font-family:Tahoma,"Segoe UI",sans-serif;line-height:1.8}.page{width:min(980px,calc(100% - 28px));margin:28px auto 56px}.hero{position:relative;overflow:hidden;border-radius:28px;background:linear-gradient(135deg,#4c1d95 0,#6d28d9 58%,#8b5cf6 100%);color:#fff;padding:25px 28px 27px;box-shadow:0 24px 65px rgba(76,29,149,.18)}.hero:before{content:"";position:absolute;left:-85px;top:-105px;width:260px;height:260px;border-radius:50%;background:rgba(255,255,255,.10)}.hero:after{content:"";position:absolute;right:-80px;bottom:-145px;width:300px;height:300px;border-radius:50%;background:rgba(255,255,255,.06)}.top{position:relative;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:18px}.brand{display:flex;align-items:center;gap:12px}.logo-shell{display:grid;width:52px;height:52px;place-items:center;border-radius:17px;background:#fff;box-shadow:0 12px 30px rgba(31,10,79,.22)}.logo{width:46px;height:46px;object-fit:contain}.wordmark{font-size:23px;font-weight:900;line-height:1.2}.brand-sub{margin-top:2px;font-size:10px;font-weight:800;color:rgba(255,255,255,.70)}.date{font-size:10px;font-weight:800;color:rgba(255,255,255,.72);white-space:nowrap}.hero h1{position:relative;z-index:1;margin:22px 0 5px;font-size:30px;line-height:1.5}.hero p{position:relative;z-index:1;margin:0;max-width:680px;font-size:12px;font-weight:700;color:rgba(255,255,255,.78)}.summary{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin:14px 0}.metric{border:1px solid var(--line);background:rgba(255,255,255,.96);border-radius:19px;padding:14px 12px;text-align:center;box-shadow:0 10px 30px rgba(43,31,93,.045)}.metric strong{display:block;color:var(--brand);font-size:20px;line-height:1.25}.metric span{display:block;margin-top:5px;color:var(--muted);font-size:10px;font-weight:800}.section{margin-top:12px;border:1px solid var(--line);background:rgba(255,255,255,.97);border-radius:24px;padding:19px 20px;box-shadow:0 12px 36px rgba(43,31,93,.04);break-inside:avoid}.section-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}.section-title h2{font-size:16px;margin:0}.section-title span{font-size:10px;font-weight:900;color:var(--brand);background:#f5efff;padding:4px 9px;border-radius:999px}.profile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.field{padding:11px 12px;border:1px solid #f0edf5;background:var(--soft);border-radius:15px}.field span{display:block;font-size:9px;font-weight:800;color:var(--muted)}.field strong{display:block;margin-top:2px;font-size:12px;overflow-wrap:anywhere}.list{display:grid;gap:7px}.item{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:10px 12px;border:1px solid #f1eef6;background:#fcfbfe;border-radius:14px}.item-main{min-width:0}.item strong{display:block;font-size:12px}.item strong a{color:var(--ink);text-decoration:none}.item strong a:hover{color:var(--brand)}.item span{display:block;margin-top:2px;color:var(--muted);font-size:10px}.item time{flex:0 0 auto;color:#9992a3;font-size:9px}.empty{margin:0;color:var(--muted);font-size:11px}.note{margin-top:14px;padding:14px 16px;border:1px solid #dcefe7;background:#f4fbf8;border-radius:18px;color:var(--green);font-size:10px;font-weight:700}.footer{display:flex;justify-content:space-between;gap:16px;margin-top:18px;padding:0 3px;color:#a09aa8;font-size:9px}.footer a{color:var(--brand);font-weight:900;text-decoration:none}@media(max-width:780px){.summary{grid-template-columns:repeat(3,1fr)}.hero{padding:22px}.hero h1{font-size:26px}}@media(max-width:560px){.page{width:100%;margin:0;background:#fff}.hero{border-radius:0;box-shadow:none}.top{align-items:flex-start}.date{white-space:normal;text-align:left}.summary{grid-template-columns:repeat(2,1fr);padding:0 14px}.section{margin:10px 14px 0;border-radius:20px;padding:16px}.profile{grid-template-columns:1fr}.item{flex-direction:column;gap:3px}.footer{padding:0 16px 18px}}@media print{body{background:#fff}.page{width:100%;margin:0}.hero,.metric,.section{box-shadow:none}.hero{-webkit-print-color-adjust:exact;print-color-adjust:exact}.item,.section{break-inside:avoid}}
</style>
</head>
<body><main class="page">
<section class="hero">
  <div class="top"><div class="brand"><span class="logo-shell"><img class="logo" src="${logoDataUri}" alt="رواج" /></span><div><div class="wordmark">رواج</div><div class="brand-sub">خروجی شخصی حساب</div></div></div><div class="date">${escapeHtml(faDate(data.generatedAt))}</div></div>
  <h1>داده‌های من</h1>
  <p>اطلاعات قابل‌دریافت این حساب، مرتب و آماده مرور یا چاپ.</p>
</section>
<div class="summary">
  <div class="metric"><strong>${faNumber(summary.products)}</strong><span>محصول</span></div>
  <div class="metric"><strong>${faNumber(summary.needs)}</strong><span>نیاز</span></div>
  <div class="metric"><strong>${faNumber(summary.campaigns)}</strong><span>همراهی</span></div>
  <div class="metric"><strong>${faNumber(summary.savedItems)}</strong><span>ذخیره</span></div>
  <div class="metric"><strong>${faNumber(summary.follows)}</strong><span>دنبال‌شده</span></div>
  <div class="metric"><strong>${faNumber(summary.payments)}</strong><span>پرداخت</span></div>
</div>
<section class="section"><div class="section-title"><h2>حساب</h2><span>اطلاعات اصلی</span></div><div class="profile">
  <div class="field"><span>نام</span><strong>${escapeHtml(account.name || "—")}</strong></div>
  <div class="field"><span>نام کاربری</span><strong>${escapeHtml(account.username || "—")}</strong></div>
  <div class="field"><span>ایمیل</span><strong dir="ltr">${escapeHtml(account.email || "—")}</strong></div>
  <div class="field"><span>شماره تماس</span><strong dir="ltr">${escapeHtml(account.phone || "—")}</strong></div>
  <div class="field"><span>شهر</span><strong>${escapeHtml(account.city || "—")}</strong></div>
  <div class="field"><span>عضویت</span><strong>${escapeHtml(faDate(account.createdAt))}</strong></div>
</div></section>
${section("ذخیره‌ها", savedRows.length, rowList(savedRows))}
${section("دنبال‌شده‌ها", followRows.length, rowList(followRows))}
${section("محصولات", productRows.length, rowList(productRows))}
${section("نیازها", needRows.length, rowList(needRows))}
${section("همراهی‌ها", campaignRows.length, rowList(campaignRows))}
${section("پرداخت‌ها", paymentRows.length, rowList(paymentRows))}
${section("فعالیت‌ها", data.activity?.length ?? 0, `${rowList(activityRows)}${(data.activity?.length ?? 0) > activity.length ? '<p class="empty" style="margin-top:8px">فهرست کامل فعالیت‌ها در فایل JSON قرار دارد.</p>' : ""}`)}
<div class="note">رمزها، توکن‌ها و اطلاعات امنیتی داخلی در این خروجی قرار نمی‌گیرند.</div>
<div class="footer"><span>فایل شخصی شما</span><a href="${RAWAG_ORIGIN}">rawag.ir</a></div>
</main></body></html>`;
}

function readStoredZip(buffer: Buffer): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let offset = 0;
  while (offset + 30 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    if (method !== 0) throw new Error("Unsupported data export ZIP method");
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > buffer.length) throw new Error("Invalid data export ZIP");
    entries.push({
      name: buffer.subarray(nameStart, nameStart + nameLength).toString("utf8"),
      data: Buffer.from(buffer.subarray(dataStart, dataEnd)),
    });
    offset = dataEnd;
  }
  return entries;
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
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function zipStored(files: ZipEntry[], date = new Date()) {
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

export async function simplifyUserDataExportPresentation(bundle: ExportBundle): Promise<ExportBundle> {
  const entries = readStoredZip(bundle.bytes);
  const jsonEntry = entries.find((entry) => entry.name === "rawag-data.json");
  if (!jsonEntry) return bundle;

  const data = JSON.parse(jsonEntry.data.toString("utf8")) as ExportData;
  const generatedAt = data.generatedAt ? new Date(data.generatedAt) : new Date();
  const logoDataUri = await resolveLogoDataUri();
  const report = reportHtml(data, logoDataUri);
  const readme = `رواج — داده‌های من\n\nفایل‌ها:\n- rawag-data.json: نسخه ساختاریافته اطلاعات حساب\n- report.html: نسخه خوانا برای مرور و چاپ\n\nرمزها، توکن‌ها و اطلاعات امنیتی داخلی در این خروجی قرار نمی‌گیرند.\n\n${RAWAG_ORIGIN}\n`;

  return {
    fileName: bundle.fileName,
    bytes: zipStored(
      [
        { name: "rawag-data.json", data: jsonEntry.data },
        { name: "report.html", data: Buffer.from(report, "utf8") },
        { name: "README.txt", data: Buffer.from(readme, "utf8") },
      ],
      Number.isNaN(generatedAt.getTime()) ? new Date() : generatedAt,
    ),
  };
}
