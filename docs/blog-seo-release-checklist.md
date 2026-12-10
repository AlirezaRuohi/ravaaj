# Ravaaj blog SEO / GEO / AEO release checklist

Baseline from Search Console, 2026-09-07 to 2026-12-07: /blog/ article pages recorded one impression, zero clicks and no reported Google generative-AI impressions. Four checked currently listed articles were indexed. These are historical observations, not a promise of future ranking or citation.

## Editorial intent (hypotheses, not verified search volume)
- get-first-100-users: جذب اولین کاربران محصول بدون تبلیغات — acquisition plan and actual activation, not paid traffic.
- validate-problem-before-mvp: اعتبارسنجی مسئله پیش از ساخت MVP — concrete interview and experiment process.
- why-iranian-digital-products-go-unnoticed: دیده شدن محصولات دیجیتال ایرانی — distribution and discovery, not unsupported market statistics.
- ai-era-product-success: موفقیت محصول در عصر هوش مصنوعی — customer value, distribution and sustainable growth; retain existing short answer and sources.
- /guide/discover-iranian-digital-tools: user-side discovery and comparison. /launch: maker-side launch process. Avoid creating duplicate articles for those same intents.

## Before future publication
Confirm unique intent, accurate headline/excerpt, a direct useful answer if appropriate, descriptive headings, verifiable sources for quantitative claims, genuine publisher/author attribution, relevant links to currently public pages, and adequate image alt text. Never invent an individual byline, independent endorsement, customer interview or research data. Editorial supplements in code are deliberately scoped to reviewed slugs; do not claim a CMS body has been rewritten.

## Deployment verification
Run node scripts/check-blog-seo.mjs https://ravaaj.ir after deployment. Verify the four public article URLs and the launch links, permanent redirect from find-first-100-users only if the successor is publicly published, and no redirect from unrelated missing articles. Inspect the current public sitemap and Article/Breadcrumb markup in Google tools. Check actual author identity before assigning any personal byline. Monitor Search Console with page filter /blog/ separately from the site, including generativeAi scope; no result is not a claim of no external AI citation. Compare equivalent pre/post periods and avoid title changes on a single impression. The Iran/Persian OpenSEO AI tracker is not configured; do not invent visibility rates.
