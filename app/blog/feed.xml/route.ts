import { listPublishedBlogArticles } from "@/lib/blog/article-store";
import { getPublicSiteUrl } from "@/lib/site-url";

export const dynamic = "force-dynamic";

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export async function GET() {
  try {
    // The source enforces both published status and due-date visibility.
    const articles = (await listPublishedBlogArticles())
      .slice().sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 50);
    const origin = getPublicSiteUrl();
    const items = articles.map((article) => {
      const url = `${origin}/blog/${encodeURIComponent(article.slug)}`;
      return `<item><title>${escapeXml(article.title)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid><description>${escapeXml(article.excerpt)}</description><pubDate>${new Date(article.publishedAt).toUTCString()}</pubDate></item>`;
    }).join("");
    const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>مجله رواج</title><link>${escapeXml(origin + "/blog")}</link><description>مقاله‌ها و راهنماهای رواج</description><language>fa-IR</language>${items}</channel></rss>`;
    return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch (error) {
    console.error("[blog:feed] editorial feed unavailable", error);
    return new Response("Feed temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
