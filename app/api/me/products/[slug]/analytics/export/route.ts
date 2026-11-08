import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { canExportMakerAnalytics, getMakerProductAnalytics } from "@/lib/product-analytics/maker-reports";
import { MakerAnalyticsRangeError } from "@/lib/product-analytics/maker-access";
import { MAKER_PRODUCT_ANALYTICS_ENABLED } from "@/lib/product-analytics/owner-visibility";
import { csvCell } from "@/lib/security/csv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!MAKER_PRODUCT_ANALYTICS_ENABLED) return NextResponse.json({ ok: false, message: "گزارش بازدید هنوز منتشر نشده است." }, { status: 404 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });

  const url = new URL(request.url);
  try {
    const analytics = await getMakerProductAnalytics({
      userId,
      slug: decodeURIComponent((await params).slug),
      requestedDays: url.searchParams.get("days"),
      strictRange: true,
      includeSources: true,
    });
    if (!analytics) return NextResponse.json({ ok: false, message: "محصول پیدا نشد یا دسترسی نداری." }, { status: 404 });
    if (!canExportMakerAnalytics(analytics.access)) {
      return NextResponse.json({ ok: false, message: "خروجی داده در رواج پلاس فعال است." }, { status: 403 });
    }

    const lines: Array<Array<string | number>> = [
      ["نوع", "تاریخ/منبع", "بازدید معتبر", "کلیک خروجی", "رویداد تعامل", "نشست", "سهم نشست"],
      ...analytics.report.series.map((item) => [
        "روزانه",
        item.day,
        item.validViews ?? "",
        item.outboundClicks ?? "",
        item.interactionEvents ?? "",
        "",
        "",
      ]),
      ...analytics.sources.map((item) => [
        "منبع ورودی",
        item.channel,
        item.views,
        item.outboundClicks,
        "",
        item.sessions,
        item.sessionShare == null ? "" : (item.sessionShare * 100).toFixed(2),
      ]),
    ];

    const csv = "\uFEFF" + lines.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const filename = `rawag-${analytics.product.slug}-analytics-${analytics.days.effective}d.csv`;
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof MakerAnalyticsRangeError) {
      return NextResponse.json({
        ok: false,
        code: error.code,
        message: error.message,
        maxDays: error.maxDays,
      }, { status: 403 });
    }
    console.error("[maker-analytics-export] failed", error);
    return NextResponse.json({ ok: false, message: "ساخت خروجی تحلیل ناموفق بود." }, { status: 500 });
  }
}
