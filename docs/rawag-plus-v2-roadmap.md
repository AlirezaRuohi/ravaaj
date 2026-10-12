# Rawag Plus V2 — phased delivery contract

Reference: `Rawag_Plus_Plans_Catalog_FA(1).docx` (11 October 2026, proposed catalog). This file is a technical roadmap, not a claim that any new feature is live.

## Non-negotiable rules
1. Legacy `free` and `pro` subscription records remain valid while V2 rolls out; V2 keys are `discover`, `growth`, `peak`. Do not silently remap paid `pro` users.
2. `discover` benefits belong to the subscriber account. `growth` management and service quotas belong to one workspace. `peak` contains both benefit groups without double-counting quotas. Invited members never inherit the owner's personal benefits.
3. Prices must come from an audited database plan catalog. The DOCX prices are proposals, not a production default. Do not hardcode payment prices or advertise purchase before readiness checks.
4. Never delete existing content, members, messages, reservations or offers on downgrade. Block new over-quota mutations and explain which actions are unavailable.
5. Monthly quotas reset at the account/workspace's own billing boundary. Annual prepayment does not unlock twelve monthly service buckets immediately. Human services reserved while entitled remain deliverable even if the period expires.
6. Product listing and details, approved upcoming launches and basic public participation must remain free as described in the catalog.
7. All UI work follows `AGENTS.md` and the official ui-ux-pro-max-skill; use established Rawag components and Persian RTL.
8. Each phase gets a separate reviewable PR and preview; production DB migration, `RAWAG_PLUS_SALES_ENABLED` changes and production deployment have independent release gates.

## Required admin pricing center (Phase 1 + Phase 5 acceptance dependency)
- The Rawag admin panel must provide a single clearly discoverable **Rawag Plus > Pricing & Packages** area, with separate tabs for **Plans** and **18 Add-on Services**; the super administrator must be able to set and change prices without a code change or redeploy.
- Plans: independently manage `discover`, `growth`, and `peak` prices for 1, 3, 6 and 12 months (or an explicitly supported monthly/annual billing policy). Show the effective price, prior version, price per period and visible status; support publishing/unpublishing a new offer without deleting historical prices.
- Add-ons: independently set the approved cost per code, quantity/credit or capacity, duration, and validity for all 18 catalog services; enable or disable sale of an item. The existing `/admin/plus-v2/addons` price editor is a starting point, **not** proof that every service is purchasable or fulfillable.
- For both catalogs: persist authoritative currency **IRT/toman**, approved numeric prices and effective dates; support draft vs published status, change reason, versioning and admin audit showing who changed which price and when. Display clear loading, validation, confirmation, and success/error states in the mobile-responsive RTL admin UI.
- Limit writes to a **dedicated pricing-management permission** (super admin by default; only explicitly delegated staff if authorized). Protect server mutations with auth, RBAC, same-origin/CSRF, rate limiting, strict payload bounds, and atomic DB updates. A regular maker or customer must never edit prices.
- Never trust an amount supplied from the browser. Checkout must re-evaluate an approved price server-side, bind it to an expiring quote and price version, and verify the paid amount at the provider callback. On a concurrent price change, re-quote before any charge; never silently change or back-charge an existing verified subscription/order.
- Preserve transaction-level **price snapshots** for paid orders, renewals, refunds and reports. New price versions apply only to new confirmed orders or explicitly disclosed renewal terms; existing purchased entitlement remains valid.
- Price configuration alone does **not** activate checkout, gateway, product fulfillment or production feature flags. Never invent a default price if admin has not approved one. Include independent admin and customer QA for plan prices, add-on prices, disabled items, underpayment, duplicate payment, refund and price edits mid-checkout.


Deliverables: V2 catalog typed separately from legacy `pro`, product/UX mapping, durable RTL design instructions, non-purchasable preview and contract tests.
Acceptance: legacy production behavior untouched; `discover` and `growth` independent, `peak` union, quotas in code equal catalog, no payments exposed.

## Phase 1 — multi-plan billing, entitlement and migrations
Extend Plan, Subscription and entitlement evaluation for three keys and existing `pro`, account vs workspace scopes, monthly and annual periods, idempotent payment fulfillment and downgrade. Support continuous-membership counters and monthly quota-period keys. Add audit trails and payment integration tests. Do not enable sales.
Acceptance: no overlapping effective subscriptions; clear combination policy for independently purchased discover and growth; precise upgrade/downgrade/refund rules and tests with old records. **Additionally, all three V2 plan prices and supported durations must be editable and auditable by an authorized administrator inside the admin panel, and enforced by server-side quotes without requiring a deployment.**

## Phase 2 — workspace, media, analytics and growth tools
Enforce 1/3/5 member limits (including owner), 30/60/90 MiB per content, 500/1024/2048 MiB per workspace, media variants, and account-aware feature gates. Extend existing product-feedback/reactions to four configurable choices plus free text for approved product/need/campaign. Validate authorized access, reporting/CSV, badge design assets and performance summaries.
Acceptance: server-side transactional enforcement, correct usage UI, concurrency and downgrade tests.

## Phase 3 — discover member experience
Implement opt-in pre-launch private messages with maker, verified partner offers with capacity/redemption/terms, one textual product-selection request per month, user preferences and budget-driven notifications, ad suppression, and priority support. Retain free conversation after launch if maker opts in.
Acceptance: account-scoped gate for discover and peak, maker can always answer, no display of unavailable offers.

## Phase 4 — growth services and fulfillment
Implement 7-day boost slot allocation (growth 1/month, peak 3/month), LinkedIn introductions (1/2 per month), articles (growth one after 3 consecutive months; peak one/month), follower campaigns (2/6 and 500/2000 deliveries), consultation (20/45 minutes) and booking/cancellation rules. Capture consent and never expose follower contact data to makers.
Acceptance: each quota is atomically reserved/consumed, admin processing and delivery receipt exists, budget/capacity checked, no implied results guarantee.

## Phase 5 — add-on store and complete customer journeys
Independent add-on entitlements/quotas: ads-free, early messaging, partner offers, selection help, personal notifications, priority support, boosts, feedback, advanced conversations, analytics, badges, LinkedIn, articles, follower campaigns, SMS credits, extra seats, media, meetings. Prevent double payment for unused included quotas; specify add-on expiry and scope.
Acceptance: every paid action has checkout, confirmation, fulfillment, usage and refund/cancellation visibility. **The administrator must also be able to configure, approve, disable and version prices of every one of the 18 add-on services from the same admin pricing center; verify customer prices follow the published catalog without manual code edits.**

## Phase 6 — release gates and gradual activation
Backup/restore rehearsal, incremental migrations, accurate annual/monthly billing copy, full RBAC and abuse-rate tests, end-to-end purchase/expiry/refund tests, RTL responsive/a11y/reduced-motion, SEO constraints, notification delivery, load checks, admin capacity management, smoke and rollback rehearsals. **Phase 6 release evidence must explicitly include successful admin pricing edits for plans and all 18 add-ons, RBAC denial, historical-price preservation and price-change-during-checkout behavior.** Enable sales for one validated cohort only after explicit release approval.

## Current status (first delivery)
Phase 0: implemented on a dedicated PR branch pending CI and preview review. Phases 1–6: not claimed complete. Existing legacy `pro` implementation is distinct from this V2 roadmap.
