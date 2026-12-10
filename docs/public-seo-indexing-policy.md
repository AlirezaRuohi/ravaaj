# Public SEO indexing policy

- Keep /search and /status crawlable but noindex, including empty and arbitrary search queries.
- For exact interactive list paths, noindex non-tracking query variants using the shared policy and X-Robots-Tag. Keep clean listing routes and tracking-only URLs canonical/indexable. Do not change actual navigation, API calls, category ordering, authentication or notification behavior.
- Current product, need and campaign pagination is client/API based; query page=2 does not render a distinct server list. If SSR pagination is added, explicitly revisit policy and use self-canonical URLs for real independent pages.
- Existing product/need/campaign detail and curated category indexing rules remain authoritative; never apply a blanket prefix rule.
- Keep sitemap canonical only. Don't block search in robots.txt while Google still needs to read noindex. A noindex tag does not prevent crawling; review crawl data before deciding future restrictions.
- Do not use 404 for normal empty search results; genuine missing entities should use 404 or 410; redirect only if a relevant replacement exists.
- Run node scripts/check-public-indexing.mjs https://ravaaj.ir after deploying. Then inspect /search and known filtered URLs in Search Console after a new crawl; don't claim removal from index before verification. Inspect canonical real detail pages separately.
- Search Console sample (previous audit): /search indexed, two query variants alternate canonical, six URLs unknown, www/search robots blocked. These ten samples do not prove an exhaustive index inventory.
