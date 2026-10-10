# Rawag services rollout — Preview only

## Boundaries
- Repo: `AlirezaRuohi/rawag`.
- Preview branch: `feature/services-preview-nav-layout-20261009`; Draft PR #87.
- No automatic merge to master or Production release without explicit user approval.
- Preserve the public site's existing smooth scrolling; avoid global scroll regressions.
- Content: Persian, concise, specific, no fake statistics, testimonials or portfolio.
- Service detail pages do not require a registered product/startup.

## Ordered service pages
| Service id | Public route | Status |
| --- | --- | --- |
| development | `/services/development` | Preview READY; SSR verified (200); browser and form persistence unverified |
| design | `/services/design` | Preview READY; SSR verified (200); browser and form persistence unverified |
| marketing | `/services/marketing` | Preview READY; SSR verified (200); browser and form persistence unverified |
| legal | `/services/legal` | Preview READY; SSR verified (200); browser and form persistence unverified |
| finance | `/services/finance` | Preview READY; SSR verified (200); browser and form persistence unverified |
| consulting | `/services/consulting` | Preview READY; SSR verified (200); browser and form persistence unverified |
| support | `/services/support` | Preview READY; SSR verified (200); browser and form persistence unverified |
| investment | `/services/investment` | Preview READY; SSR verified (200); browser and form persistence unverified |
| knowledge | `/services/knowledge` | Preview READY; SSR verified (200); browser and form persistence unverified |

## Development detail scope
- Eight asymmetric service cards: 2 larger cards + 3 + 3 on desktop; tablet and mobile responsive layouts.
- Keep generous 3D hero while limiting repeated animations and repaints.
- Removed public 'sample project applications' and customer testimonial sections.
- Smooth scroll remains enabled (unchanged global scroll logic).
- Compare site structure to Halo Lab, Arounda, Websima; actual private source code not available.

## Release validation
After each verified READY preview deploy, score with evidence (0–100):
- UI/UX 20 points
- Scroll/performance 20
- Responsive layouts 15
- Accessibility 15
- SEO 10
- Working inquiry flow 10
- Engineering/security 10

Never claim >=90 if browser/performance/security evidence is unavailable. Record unverified areas as unknown, note defects and rerun a bounded fix/deploy cycle. Include preview URL and commit SHA.

## Next: customer and admin service workflow
Only after service pages are validated, inspect actual existing API/database and implement in reviewed incremental changes:
- Request model independent of product; id, category, customer contact/account, description, status, timestamps and audit history.
- Customer dashboard: request list, statuses, tracking, detail, communication; privacy and access control.
- Admin dashboard: triage, assignment, status changes, internal notes, responses, notifications, filters and auditing.
- Authorization checks, abuse limits, validation, transactional integrity, safe migrations, tests and release rollout.

## Progress
- The latest branch has eight cards, an asymmetrical desktop grid, a larger hero than the immediately preceding compact iteration, and removed project-example and review sections.
- Browser-based performance measurements have NOT yet been completed.
- RewriteLy widget was invoked for text adaptation; it returned a `needsProcessing` state, not a completed rewritten body, so no authored rewrite should be falsely attributed to its output.
- Recheck latest GitHub head + Vercel Preview status before starting further edits; this file is only a checkpoint, not deployment proof.

## 2026-10-10 — Development service inquiry (pending verification)
- All eight development offering cards open a form with the corresponding preselected subcategory and full-card hover/focus.
- Category is «برنامه‌نویسی»; subcategory is optional, clearable, and supports «سایر».
- All other development CTAs also open the request form without subcategory preselection.
- Uses existing rate-limited `/api/contact` and contact-message tracking; dedicated services DB/dashboard is not implemented yet.
- Browser validation, real submission, scroll measurement and evidence-based score remain pending.

## 2026-10-10 — Preview database configuration audit
- Vercel project `rawag` Preview deployment `cec3280` is READY. Live GET of `/services/development` returned HTTP 200; SSR includes all 8 accessible card labels and optional subcategory options including «سایر».
- Vercel environment inventory confirms `DATABASE_URL` is scoped to Production only. `DIRECT_URL` is also Production-only.
- Existing PostgreSQL integration variables are scoped jointly to Production and Preview through the SAME `supabase-coffee-island` integration store; data isolation **has not been verified**. Never copy them as Preview `DATABASE_URL` before confirming isolation.
- The DB store is a Supabase free-plan integration and its Vercel database connector is read-only. An independent Preview database/branch plus dedicated `DATABASE_URL` and `DIRECT_URL` must be provisioned via authorized Supabase access, then schema deployed and a synthetic create/read/delete smoke check performed.
- Contact POST now fails closed with JSON HTTP 503 when `DATABASE_URL` is unavailable, and handles DB write failure gracefully. It cannot honestly report success before persistence. Actual Preview form persistence remains **unverified**.
- Suggested connecting Supabase management to provide capability to create/isolate Preview database and inspect schema. No credentials were copied, no Production changes, and no test records were written.

## 2026-10-10 — Development FAQ single-row accordion
- Changed `/services/development` FAQ from a two-column tile grid to a centered single-column list, one compact question per full-width row with an index and a directional chevron.
- Native `<details>` keeps semantic keyboard and screen-reader operation; question text stays on one visible line with ellipsis on narrow screens and full wording in the DOM/title. Answers are revealed on expansion only.
- Subtle lavender hover/expanded states; restrained transitions and reduced-motion support retained. No other service layout, requests, database or Production paths changed.
- Await Preview build verification and real browser/mobile visual verification before scoring.

## 2026-10-10 — Eight category-specific service detail pages
- Added isolated URLs via Next.js `/services/[service]` for design, marketing, legal, finance, consulting, support, investment and knowledge, with per-category content, SEO metadata, image, theme, 8 clickable subservice cards in 2+3+3 desktop rows and compact single-line accessible FAQ accordion.
- Linked every category card on `/services` to its corresponding detail URL; preserved the main page general inquiry button and independent `/services/development`.
- Every subservice card opens the existing contact inquiry modal with category fixed and subcategory preselected. Subcategory remains optional and has `سایر`. Submission uses existing rate-limited `/api/contact`; Preview database still requires dedicated safe connection, so functional persistence is not claimed.
- Each page has dedicated SSR title, canonical, OpenGraph and schema.org Service/OfferCatalog; eight URLs are enumerated by `generateStaticParams`.
- No testimonials, fake claims or project requirement. Visual interaction, Lighthouse scroll test, mobile browser and live inquiry persistence remain unverified; do not score without evidence.
- RewriteLy_Humanizer `adapt_to_channel` called on sample design text and returned `needsProcessing: true`, not a completed rewrite. Text above is authored, not attributed to RewriteLy.

## 2026-10-10 — Service routes deployed and sitemap integration
- Commit `2467d367` deployed READY at `https://rawag-40444kd68-alirezas-projects-891f95ca.vercel.app`.
- Verified by authenticated GET: each of eight new detail pages returned 200 with an H1, correct page title, canonical, Service JSON-LD, 8 clickable request cards, optional subcategory and `سایر`, and 4 native single-row FAQ accordions.
- Main `/services` returned 200 and exposes all nine correct service detail links.
- Added `/services` and all nine detail URLs to `app/sitemap.ts` static entries, sourced from the same `detailIds` catalog that drives the eight dynamic routes. Sitemap Preview build verification pending at this checkpoint.
- Unit suite, lint, TS and Next build for commit `2467d367` passed. True browser interactions, Lighthouse, scroll return-to-hero performance and persistent contact DB POST remain untested; score out of 100 unknown and not 90+.

## 2026-10-10 — Compact service request modal UX revision
- User screenshot identified oversized native subcategory select/dropdown, awkward dialog placement and infinitely vertically resizable request description.
- Added reusable accessible combobox-style subcategory picker for all nine service details. It preserves the optional empty choice, 8 exact options and `سایر`; keyboard arrows, Home/End, Enter/Space, Escape and pointer selection with bounded in-flow scrollable options list. No native unbounded select popup.
- Centered dialogs in the top layer with explicit viewport bounds and internal scrolling; reduced typography and padding; contact/name share a row on desktop and stack on mobile.
- Capped description height to 100px, disabled manual resize and enabled internal scrolling. Existing `/api/contact` logic and Preview-only deployment scope unchanged.
- Await Vercel build, real browser interaction validation and evidence-based QA score. No changes to Production database.

## 2026-10-10 — Unified service pages, contextual icons, varied 12-column offerings
- User requested removal of generic AI/sparkle motifs, reusing the same detail design for development, and different 8-card compositions across all services.
- `/services/development` now renders the shared `ServiceDetailClient` with eight original development offerings and the same compact request picker, centered dialog, FAQ and design system as the other eight pages. Preserved dedicated development metadata and semantic Service JSON-LD with current subservice catalog.
- Shared service design has no `Sparkles` glyphs: category-specific functional hero and card icons replace generic decorative sparkle motifs. New icons are selected per service specialty.
- Each of the 9 service pages has a different explicit 8-element 12-column grid layout; each validates 2 cards (12 columns), then 3 cards (12), then 3 cards (12), using widths 3–8 columns. Tablet reflows to two equal cards per row and mobile to one per row.
- Existing `/services/[service]` static params intentionally cover the other eight routes; development stays the explicit static page to avoid route collision. Sitemap includes development once.
- No modifications to main/master, Production, DB or API. Await build READY and actual browser visual/scroll/form smoke testing before asserting full UX validation or a score.

## 2026-10-10 — Picker overlay and shared development styling (pending deployment verification)
- Changed the optional subcategory empty-choice label to «مطمئن نیستم و نیاز به مشاوره دارم» without changing its empty value or API contract.
- Changed the shared nine-service subcategory listbox to absolute-positioned overlay with a raised stacking context, so opening it does not push contact/description fields down.
- Restored shared hero/section elements and removed development-only hero/background/eyebrow overrides. Kept the distinctive gold underline on the development heading.
- No changes to API, database, master or Production. Verify the new Preview build and test dropdown pointer/keyboard, viewport clipping, form and bottom-to-top scroll before scoring.

## 2026-10-10 — Hover motion for service cards (awaiting Preview build and visual QA)
- Shared nine-service offer cards now have short transform-based lift, accent halo fade-in, icon tilt, title/index emphasis and directional arrow movement on hover and keyboard focus.
- Service landing cards retain their existing hover lift/image rotation and gain a subtle highlight overlay plus focus-visible counterpart. Primary/secondary service CTAs receive restrained lift and arrow motion.
- No continuous animation, new JS, dependency or image; hover motion uses transform and opacity, with reduced-motion override and no global scroll changes.
- Need READY Preview build, visual pointer/keyboard verification, mobile and bottom-to-hero scroll profiling before evidence-based scoring.

## 2026-10-10 — Filled white hover arrow on the eight offering cards (pending Preview QA)
- Wrapped the shared detail-page ArrowUpLeft glyph in a fixed 42px circular holder for each of the eight offers across all nine services.
- On pointer hover or keyboard focus, the holder transitions to a fully white circular background with a soft shadow, and the glyph rotates 45 degrees to point straight upward. Kept the original directional cue outside interaction, reserved layout space to avoid shifts, and preserved reduced-motion behavior.
- No changes to service links, request logic, APIs, database or Production. Check Preview READY, mobile/keyboard visuals, and browser hover before final QA score.

## 2026-10-10 — Hero orbits, functional discovery CTA, and new final request banner (pending Preview QA)
- Animated the hero's two decorative rings at slow opposing speeds using compositor-friendly transform rotation; asymmetric orbit markers make motion visible. Existing reduced-motion CSS disables animations.
- The hero «آشنایی با خدمات» link now deliberately focuses and smoothly scrolls to the 8 offering cards, updates the anchor, and gives the first card a one-time guidance pulse. Respects reduced-motion preference and fixed header scroll-margin.
- Removed the redundant «اول مسئله، بعد راه‌حل» intermediate banner from the shared nine-service detail template.
- Redesigned the ending «برای شروع / درخواستت را توضیح بده» call to action as a premium high-contrast violet/gold card with a lazy-loaded existing category-specific 3D illustration, responsive image layout, and unchanged real request-dialog action. No new images or network sources.
- API, databases, production and master untouched. Verify build and live desktop/mobile browser actions, scroll performance and accessibility before scoring.

## 2026-10-10 — Discover-services button and intent-led Persian hooks (pending QA)
- The /services hero «مشاهده خدمات» anchor now intercepts click only when its target exists, updates #services-categories, focuses the section without browser jump, and scrolls with native smooth motion (or auto for prefers-reduced-motion); anchored section has scroll margin and a one-shot CSS cue. Fallback href remains usable without JS.
- Landing headline/description, all nine service card summaries, category chooser, process headline and uncertain-user CTA now address real pain points and explain a concrete next action; no unsupported success/revenue/ranking guarantees.
- The nine service detail pages have distinct problem-led hero headlines, evidence-grounded leads/intros and tailored closing CTA prompts. Shared service offer/procedure helper copy and trust copy were revised to communicate the request flow.
- Only presentation strings, per-service display metadata, scroll interaction and styling were modified. The request modal/API contract, databases, Production and master remain unchanged.
- Pending: Vercel Preview lint/typecheck/tests/build, browser click/scroll/focus, mobile viewport and conversion-flow QA; quantitative score unknown until tested.

## 2026-10-10 — Remove redundant service-page microcopy and sharpen need-led hooks
- Removed the visible «انتخاب زیرگروه اختیاری است» banner note across all 9 service detail pages, along with generic hero reassurance pills, redundant modal intro and decorative «برای شروع» kicker.
- Rewrote public services landing hero, category intro, 3-step and final help banner with specific, concise customer problems and direct next steps. Kept a transparent time/cost note.
- Rewrote the 9 service-detail hero intro paragraphs and bottom request prompts per service, retaining truthful caveats for investments and knowledge evaluations and discouraging sensitive disclosures in public legal/finance intake.
- RewriteLy_Humanizer adapt_to_channel and humanize_text were invoked with landing copy; both returned needsProcessing=true and originalText with no finished rewritten copy. No unverified plugin text was applied. Changes here are independently authored and code-reviewed.
- All changes are strictly client-visible copy/data, not request submission, API, database, master or Production. Await Preview build, browser validation and interaction QA before rating.

## 2026-10-10 — Remove offer-section helper microcopy across all nine services
- Removed both the generic offer-section kicker «چه کارهایی انجام می‌دهیم؟» and the entire explanatory paragraph «به جای شرح طولانی، از همان کاری شروع کن که برایش کمک می‌خواهی.» from the shared ServiceDetailClient.
- The section now contains only its service-specific heading followed directly by the same eight interactive offering cards. No substitute slogan or instructional text was added.
- Removed orphaned CSS for the deleted section-title paragraph. Other sections, offer copy, request dialogs, API/DB, master and Production untouched. Preview build and interactive QA pending.

## 2026-10-10 — Shared existing PostgreSQL for the services beta (awaiting runtime verification)
- User requested that beta use the existing Rawag database, not a new/branched database. Confirmed Vercel already exposes sensitive POSTGRES_PRISMA_URL to Production and Preview, but DATABASE_URL is Production-only and its secret value cannot be retrieved through the available tools.
- Set RAWAG_BETA_USE_SHARED_DATABASE=true as a branch-scoped, Preview-only Vercel setting for feature/services-preview-nav-layout-20261009. The setting does not alter Production or other branches.
- Added a narrowly guarded runtime alias inside lib/db/prisma.ts: only VERCEL_ENV=preview with explicit opt-in and missing DATABASE_URL uses the existing POSTGRES_PRISMA_URL. No credentials stored or printed, no schema migration/seed, no change to Production.
- Added 5 isolated unit checks: Preview opt-in success, Production fails closed, other Preview branches fail closed, existing DATABASE_URL preserved, absent PostgreSQL connection fails closed.
- IMPORTANT: If this shared URL targets the Production database, all test data edits, service requests, admin operations, and user data changes affect live records. Never run synthetic writes/seed or migrations as validation. Same-database identity is not independently proven because Vercel cannot reveal encrypted URL values. Verify runtime access with a read-only authenticated route before claiming all features work.

## 2026-10-10 — TypeScript fix for Preview DB alias
- Vercel build for 60790347 failed before deployment (TS2559): NodeJS.ProcessEnv could not match an all-optional weak Environment interface.
- Resolved by adding a string/undefined index signature to the environment argument type. No logic or credentials changed. Rebuild required before runtime DB connectivity can be asserted.

## 2026-10-10 — User services dashboard UI and product entry point (migration pending)
- Added a /me/services workspace-scoped dashboard section with real request list, detail/history, scoped conversation, category selection, optional owned-product dropdown and submission form; empty/loading/error states are explicit and numbers derive only from API records.
- Linked dashboard sidebar and overview, plus a service action within owned-product details. No paid/status promises are displayed; only stored status/history are presented.
- The feature requires additive 20261010190000_service_requests_workspace_product migration before database writes can work. Shared live DB is unchanged; no migration/seed/test writes executed.

## 2026-10-10 — Admin services operations, code only
- New /admin/service-requests inbox with verified admin-session ticket-management RBAC, list, status history and threaded replies; admin API status/reply writes are protected by same-origin and rate limits.
- No live schema migration or test data changes; Preview requests return explicit schema-pending until user separately approves running the additive migration.

## 2026-10-10 — Public-to-dashboard service intake integration (migration pending)
- Authenticated visitors on /services and nine detail pages submit into user-owned ServiceRequest and can optionally link one of their authorized products; anonymous users retain the existing /api/contact workflow and CT tracking. Submission errors from the new endpoint are surfaced rather than silently falling back to unowned contact messages.
- Success links open /me/services for owned requests. This code requires additive schema migration before authenticated submissions are usable.

## 2026-10-10 — Preview quality guard follow-up
- Updated initial user/admin dashboard fetching to scheduleEffectTask, consistent with existing Rawag effect scheduling. A previous intermediate Preview build failed phase-5 quality guard for synchronous state-producing calls in effects; this commit addresses both flagged lines.

## 2026-10-10 — TypeScript import and workspace deep-link fixes
- Removed a duplicate next/link import caught by Vercel TypeScript. Preserved the originating workspace selector when navigating from product management to /me/services with preselected product.
- Added a readable consultation category for general requests, and cascade cleanup of owned service data upon deletion of user/workspace (product deletion only unlinks) in both Prisma schema and pending SQL migration.
- No database migration has been executed. Rebuild required.

## 2026-10-10 — Push notification badge and PWA icon correction
- Inspected user screenshot: purple solid square in notification origin identity; right-side large image is separate. Root cause in notification badge was the masked PWA SVG with an opaque full-canvas #6823E8 rectangle; its embedded PNG logo may not survive small badge monochrome rendering. PWA manifest itself also referenced embedded-PNG SVG variants that can display just the colored background in some system identity renderers.
- Changed the notification badge to the already-deployed raster /images/brand/pwa-512.png, keeping icon and badge paths consistent in service worker, automated worker dispatch and push test. Service worker version bumped to rawag-public-v8 to refresh cache. PWA manifest any/maskable variants now reference that same static raster brand asset instead of image-embedded SVGs; browser favicon app/icon.ico unchanged.
- Added contract test and updated older manifest/favicon checks to guard PNG signature and prevent regressions to the opaque notification badge. No push was sent, no Production/master modifications, no database writes; Chrome/Windows actual notification appearance cannot be proven until browser/device QA.
