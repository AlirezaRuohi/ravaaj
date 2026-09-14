const FIRST_ARTICLES = new Set([
  "introduce-your-product-clearly",
  "validate-problem-before-mvp",
  "get-useful-user-feedback",
]);

const FIRST_PUBLISHED_AT = "2026-09-14T19:17:31Z";
const EXPANDED_PUBLISHED_AT = "2026-09-14T20:18:21Z";

export function getBlogArticlePublishedAt(slug: string) {
  return FIRST_ARTICLES.has(slug) ? FIRST_PUBLISHED_AT : EXPANDED_PUBLISHED_AT;
}

export function getBlogArticleImagePath(slug: string) {
  return `/blog/${encodeURIComponent(slug)}/opengraph-image`;
}
