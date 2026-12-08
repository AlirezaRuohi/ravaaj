// Offline HTML checks. No browser hydration, crawler credentials, or analytics are required.
const tags = (html, tag) => html.match(new RegExp(`<${tag}\\b[^>]*>`, "gi")) ?? [];
const attribute = (tag, name) => tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1] ?? "";
const htmlText = (value) => value.replace(/<[^>]+>/g, " ").replace(/&(?:nbsp|zwnj);/g, " ").replace(/\s+/g, " ").trim();

function getMeta(html, key, value) {
  const tag = tags(html, "meta").find((item) => attribute(item, key).toLowerCase() === value.toLowerCase());
  return tag ? attribute(tag, "content") : "";
}

function jsonLdNodes(html) {
  const nodes = [];
  for (const match of html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)) {
    const tag = match[0].match(/^<script\b[^>]*>/i)?.[0] ?? "";
    if (attribute(tag, "type") !== "application/ld+json") continue;
    const body = match[0].slice(tag.length).replace(/<\/script>$/i, "");
    try {
      const data = JSON.parse(body);
      nodes.push(...(Array.isArray(data) ? data : [data]).flatMap((value) => value["@graph"] ?? [value]));
    } catch {
      nodes.push({ "@type": "__INVALID_JSON_LD__" });
    }
  }
  return nodes;
}

/**
 * Verify the HTML bytes returned to a non-JavaScript crawler.
 * preview=true tolerates Vercel's deployment-level X-Robots-Tag:noindex,
 * but never tolerates an on-page noindex directive on an indexable product.
 */
export function auditProductHtml({ html, status, headers = {}, expectedCanonical, preview = false }) {
  const errors = [];
  const warnings = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  check(status === 200, `HTTP status must be 200 (received ${status})`);
  const canonicalTags = tags(html, "link").filter((item) => attribute(item, "rel").toLowerCase() === "canonical");
  check(canonicalTags.length === 1, "Exactly one canonical link is required");
  const canonical = canonicalTags.length ? attribute(canonicalTags[0], "href") : "";
  check(canonical === expectedCanonical, `Canonical mismatch: ${canonical || "(missing)"}`);
  check(!canonical.includes("rawag.ir"), "Legacy canonical domain is not allowed");

  const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  check(Boolean(title), "Server HTML must include a non-empty title");
  check(Boolean(getMeta(html, "name", "description")), "Server HTML must include a meta description");
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => htmlText(match[1])).filter(Boolean);
  check(h1.length === 1, `Exactly one visible H1 is required (found ${h1.length})`);
  check(/<main\b/i.test(html), "Server HTML must contain semantic <main>");
  check(/<h2\b/i.test(html), "Server HTML must expose product information below H1");
  const robotMeta = getMeta(html, "name", "robots").toLowerCase();
  const googlebot = getMeta(html, "name", "googlebot").toLowerCase();
  check(!/(?:^|[\s,])noindex(?:$|[\s,])/.test(robotMeta + "," + googlebot), "Indexable product must not have meta noindex");
  const headerNoindex = (typeof headers.get === "function" ? headers.get("x-robots-tag") : headers["x-robots-tag"] ?? "")?.toLowerCase() ?? "";
  if (headerNoindex.includes("noindex")) {
    if (preview) warnings.push("Preview-only X-Robots-Tag:noindex; production indexing not verified");
    else errors.push("Production response has X-Robots-Tag:noindex");
  }
  check(getMeta(html, "property", "og:url") === expectedCanonical, "OpenGraph URL must equal canonical");

  const jsonLd = jsonLdNodes(html);
  const kinds = (node) => Array.isArray(node?.["@type"]) ? node["@type"] : [node?.["@type"]];
  check(jsonLd.some((node) => kinds(node).includes("Thing") && node.url === expectedCanonical && node["@id"] === expectedCanonical + "#entity" && Boolean(node.name)), "Directory Thing JSON-LD with canonical URL and entity ID must appear in server HTML");
  const hasProductType = (value) => {
    if (Array.isArray(value)) return value.some(hasProductType);
    if (!value || typeof value !== "object") return false;
    if (kinds(value).some((kind) => /^(?:https?:\/\/schema\.org\/)?Product$/.test(String(kind)))) return true;
    return Object.values(value).some(hasProductType);
  };
  check(!jsonLd.some(hasProductType), "Directory pages must not emit unsupported Product JSON-LD");
  check(!/\bitemtype\s*=\s*["'][^"']*schema\.org\/Product(?:\s|["'])/i.test(html), "Directory pages must not emit Product microdata");
  check(jsonLd.some((node) => kinds(node).includes("BreadcrumbList")), "BreadcrumbList JSON-LD must appear in server HTML");
  check(jsonLd.some((node) => kinds(node).includes("ItemPage") && node.url === expectedCanonical), "ItemPage JSON-LD must appear in server HTML");
  check(!jsonLd.some((node) => kinds(node).includes("__INVALID_JSON_LD__")), "Invalid JSON-LD found");
  const images = tags(html, "img");
  if (!images.length) warnings.push("No HTML <img> found; check whether the product has public media");
  else check(images.every((tag) => attribute(tag, "alt").trim().length > 0), "Every server-rendered image must have alt text");
  return { ok: errors.length === 0, errors, warnings, title: htmlText(title), h1, canonical, imageCount: images.length };
}
