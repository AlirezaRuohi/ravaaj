# Rawag Plus plans: public-landing visual parity and add-on editorial audit

Date: 2026-10-12. Source comparison **completed before changes**; scoped to the `/rawag-plus-preview` page. No new artwork, Production deployment, sale or provider setup.

## Measured from actual source

| Page | Hero outer width / structure | Media / header behavior |
| --- | --- | --- |
| `/` (`components/Banner/banner.tsx`) | `max-w-[1440px]`, `px-5 sm:px-6 lg:px-8 xl:px-10`, two columns only at `xl`; desktop `xl:min-h-[620px]` | image column `xl:min-h-[640px]`; at `xl`, image left and RTL text right; on small screens text first, visual second |
| `/about` (`app/about/page.tsx`) | `max-w-[1440px]`, responsive `px-4 sm:px-6 lg:px-8`, two columns from lg | `/images/about/hero.webp` in left visual, text on right on desktop |
| `/contact` (`app/contact/page.tsx`) | `max-w-[1560px]`, `px-4 sm:px-6 lg:px-10 xl:px-14` | split responsive text and `/images/contact-hero.webp`; independent contact-page accents |
| Former `/rawag-plus-preview` | `min(1210px, calc(100% - 48px))`, with hero trapped inside pricing/cards wrapper | desktop hero `min-height:420px`; image `480px`; inconsistent with home |

Note: these are CSS/source geometry constraints rather than claims of a browser-side measured viewport screenshot.

## Implemented changes

- Extracted Rawag Plus hero into its own `heroShell` while keeping plan/add-on cards in the 1320px content container.
- Reused home hero's **1440px max width**, 20/24/32/40px breakpoint gutters, large airy background, 620px desktop min-height, 640px desktop image area, 56px large heading and 58/64px CTA sizing. At desktop the artwork remains on the left with text right; before `xl`, text precedes the artwork.
- Reused the existing `rawag-plus-hero-banner-object.webp`, adjusting only its responsive `sizes`, containment, space and scale. No image generation.
- Continued to support 320/375/390/768/1024/1440px, one/two/three-column pricing, four flexible period options, responsive category filters/search and viewport-contained dialog.
- Added a unique detailed explanation for **every one of 18 approved service IDs**: suitability, three real benefits, usage process and limitations. The modal clearly states purchase is disabled; no promise of CTR, SEO rank, delivery or business outcome.
- Added 18-service unit tests, release geometry checks and 6-viewport Playwright test scenarios including dialog content.

## Verification boundaries

- Vercel build validates static release checks, Next.js compilation, lint and types. Playwright browser test added but requires a separate real Chromium run for screenshots, scroll, header overlap, 200% zoom, RTL focus and actual layout inspection.
- No shared component or home page changed. Financial/catalog policies and `RAWAG_PLUS_V2_*` flags unchanged. All Draft PR branches remain outside Production.
