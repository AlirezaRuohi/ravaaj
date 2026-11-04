export type ProductTrafficAssessment = {
  blockReason: "known_bot" | "automation_client" | null;
  signals: string[];
};

const knownCrawler = /(?:bot|crawler|spider|slurp|bingpreview|facebookexternalhit|twitterbot|linkedinbot|whatsapp|telegrambot|lighthouse|GPTBot|ChatGPT-User|ClaudeBot|Bytespider)/i;
const explicitAutomation = /(?:headlesschrome|playwright|puppeteer|phantomjs|curl\/|python-requests|wget\/|scrapy|go-http-client|postmanruntime|node-fetch|axios\/|libwww-perl)/i;
const browserIdentity = /(?:mozilla\/5\.0|chrome\/|safari\/|firefox\/)/i;

export function assessProductAnalyticsTraffic(headers: Pick<Headers, "get">): ProductTrafficAssessment {
  const userAgent = headers.get("user-agent") || "";
  if (knownCrawler.test(userAgent)) return { blockReason: "known_bot", signals: [] };
  if (explicitAutomation.test(userAgent)) return { blockReason: "automation_client", signals: [] };

  const signals: string[] = [];
  if (!userAgent) signals.push("user_agent_missing");
  if (browserIdentity.test(userAgent)) {
    if (!headers.get("accept-language")) signals.push("language_header_missing");
    if (!headers.get("sec-fetch-site")) signals.push("fetch_metadata_missing");
  }
  if (!headers.get("origin")) signals.push("origin_header_missing");
  if (headers.get("sec-fetch-site") === "cross-site") signals.push("cross_site_fetch_metadata");
  return { blockReason: null, signals };
}
