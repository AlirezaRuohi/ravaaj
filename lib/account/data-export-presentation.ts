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

function rowList(
  rows: Array<{ title: string; detail?: string | null; meta?: string | null; href?: string | null }>,
) {
  if (!rows.length) return '<p class="empty">موردی ثبت نشده است.</p>';
  return `<div class="list">${rows
    .map((row) => {
      const title = row.href
        ? `<a href="${escapeHtml(row.href)}" target="_blank" rel="noreferrer">${escapeHtml(row.title)}</a>`
        : escapeHtml(row.title);
      return `<div class="item"><div class="item-main"><strong>${title}</strong>${row.detail ? `<span>${escapeHtml(row.detail)}</span>` : ""}</div>${row.meta ? `<time>${escapeHtml(row.meta)}</time>` : ""}</div>`;
    })
    .join("")}</div>`;
}

function section(title: string, count: number, content: string) {
  return `<section><div class="section-title"><h2>${escapeHtml(title)}</h2><span>${faNumber(count)}</span></div>${content}</section>`;
}

function reportHtml(data: ExportData) {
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
:root{color-scheme:light;--ink:#18181b;--muted:#71717a;--line:#e4e4e7;--soft:#f7f7f8;--brand:#6d28d9}*{box-sizing:border-box}body{margin:0;background:#f5f5f6;color:var(--ink);font-family:Tahoma,"Segoe UI",sans-serif;line-height:1.75}.page{width:min(880px,calc(100% - 28px));margin:28px auto;background:#fff;border:1px solid var(--line);border-radius:18px;padding:30px 34px}.top{display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:24px;border-bottom:1px solid var(--line)}.brand{display:flex;align-items:center;gap:10px}.logo{width:38px;height:38px;object-fit:contain}.brand strong{font-size:20px}.date{font-size:11px;color:var(--muted)}h1{font-size:26px;margin:28px 0 6px;line-height:1.5}.intro{margin:0;color:var(--muted);font-size:13px}.stats{display:flex;flex-wrap:wrap;gap:20px;margin:22px 0 6px;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}.stat{min-width:84px}.stat b{display:block;font-size:18px}.stat span{font-size:11px;color:var(--muted)}section{padding:24px 0;border-bottom:1px solid var(--line)}.section-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.section-title h2{font-size:15px;margin:0}.section-title span{font-size:11px;color:var(--muted);background:var(--soft);padding:2px 8px;border-radius:999px}.profile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 24px}.field{padding:9px 0;border-bottom:1px solid #f1f1f2}.field span{display:block;font-size:10px;color:var(--muted)}.field strong{display:block;margin-top:2px;font-size:12px;overflow-wrap:anywhere}.list{display:block}.item{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;padding:10px 0;border-bottom:1px solid #f1f1f2}.item:last-child{border-bottom:0}.item-main{min-width:0}.item strong{display:block;font-size:12px}.item strong a{color:var(--ink);text-decoration:none}.item strong a:hover{color:var(--brand)}.item span{display:block;margin-top:1px;color:var(--muted);font-size:10px}.item time{flex:0 0 auto;color:#a1a1aa;font-size:10px}.empty{margin:0;color:var(--muted);font-size:11px}.note{margin-top:22px;padding:13px 15px;background:var(--soft);border-radius:10px;color:var(--muted);font-size:11px}.footer{display:flex;justify-content:space-between;gap:16px;margin-top:20px;color:#a1a1aa;font-size:10px}.footer a{color:var(--brand);text-decoration:none}@media(max-width:620px){.page{width:100%;margin:0;border:0;border-radius:0;padding:22px 18px}.top{align-items:flex-start}.profile{grid-template-columns:1fr}.item{flex-direction:column;gap:2px}.stats{gap:14px}}@media print{body{background:#fff}.page{width:100%;margin:0;border:0;border-radius:0;padding:0}.item,section{break-inside:avoid}}
</style>
</head>
<body><main class="page">
<header class="top"><div class="brand"><img class="logo" src="${RAWAG_LOGO_URL}" alt="رواج" /><strong>رواج</strong></div><div class="date">${escapeHtml(faDate(data.generatedAt))}</div></header>
<h1>داده‌های من</h1>
<p class="intro">نسخه‌ای از اطلاعات قابل‌دریافت این حساب در رواج.</p>
<div class="stats">
  <div class="stat"><b>${faNumber(summary.products)}</b><span>محصول</span></div>
  <div class="stat"><b>${faNumber(summary.needs)}</b><span>نیاز</span></div>
  <div class="stat"><b>${faNumber(summary.campaigns)}</b><span>همراهی</span></div>
  <div class="stat"><b>${faNumber(summary.savedItems)}</b><span>ذخیره</span></div>
  <div class="stat"><b>${faNumber(summary.follows)}</b><span>دنبال‌شده</span></div>
  <div class="stat"><b>${faNumber(summary.payments)}</b><span>پرداخت</span></div>
</div>
<section><div class="section-title"><h2>حساب</h2></div><div class="profile">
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
<div class="note">اطلاعات امنیتی، رمزها، توکن‌ها و داده‌های داخلی رواج در این فایل قرار نمی‌گیرند.</div>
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

export function simplifyUserDataExportPresentation(bundle: ExportBundle): ExportBundle {
  const entries = readStoredZip(bundle.bytes);
  const jsonEntry = entries.find((entry) => entry.name === "rawag-data.json");
  if (!jsonEntry) return bundle;

  const data = JSON.parse(jsonEntry.data.toString("utf8")) as ExportData;
  const generatedAt = data.generatedAt ? new Date(data.generatedAt) : new Date();
  const report = reportHtml(data);
  const readme = `رواج — داده‌های من\n\nفایل‌ها:\n- rawag-data.json: نسخه ساختاریافته اطلاعات حساب\n- report.html: نسخه خوانا برای مرور و چاپ\n\nاطلاعات امنیتی و داده‌های داخلی رواج در این خروجی قرار نمی‌گیرند.\n\n${RAWAG_ORIGIN}\n`;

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
