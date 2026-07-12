function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char] ?? char);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ entity: string; slug: string }> },
) {
  const { entity, slug } = await params;
  const labels: Record<string, string> = {
    products: "محصول",
    needs: "نیاز",
    hamrahi: "همراهی",
  };
  const label = labels[entity] ?? "محتوا";
  const title = `${label} حذف شده است`;
  const body = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>${escapeHtml(title)} | رواج</title><style>body{margin:0;font-family:system-ui;background:#fbf9ff;color:#1e1235;display:grid;min-height:100vh;place-items:center}.card{max-width:560px;margin:24px;padding:32px;border:1px solid #e9ddff;border-radius:28px;background:#fff;box-shadow:0 24px 80px rgba(109,40,217,.12);text-align:center}h1{font-size:28px}p{line-height:2;color:#64748b}a{display:inline-block;margin-top:12px;padding:12px 22px;border-radius:999px;background:#6d28d9;color:white;text-decoration:none;font-weight:800}</style></head><body><main class="card"><div>410</div><h1>${escapeHtml(title)}</h1><p>این نشانی قبلاً وجود داشته، اما صاحب محتوا یا مدیریت آن را از انتشار عمومی خارج کرده است. شناسهٔ قبلی برای حفظ تاریخچه نگهداری می‌شود.</p><p><small>${escapeHtml(slug)}</small></p><a href="/">بازگشت به صفحه اصلی</a></main></body></html>`;
  return new Response(body, {
    status: 410,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
