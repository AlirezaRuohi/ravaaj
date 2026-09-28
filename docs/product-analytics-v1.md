# Product analytics contract (v1)

Status: implementation contract for the product-only analytics workstream.

## Scope

This module is intentionally limited to **products**. Needs, campaigns/hamrahi, creators, and generic analytics keep their current behavior unless a compatibility change is explicitly listed here.

Product analytics is currently an **admin-only reporting capability**. Browser collection happens on public product journeys, but no owner/user analytics dashboard is exposed in v1.

## Stable identity and time

- productId is the stable reporting key. Slug is only a snapshot/compatibility locator.
- Storage timestamps are UTC.
- Report boundaries are interpreted in an allow-listed IANA timezone. v1 supports Asia/Tehran.
- Report ranges are [from, to) (inclusive start, exclusive end).
- Default comparisons use complete, equal-length local-day ranges. An incomplete current day is not silently compared with a complete day.
- Anonymous identity is a first-party random UUID. IP and User-Agent are never visitor identity.
- The v1 anonymous browser UUID is stored in first-party localStorage and remains stable until the user/browser clears site storage. No hidden fingerprint or cross-device identity merge is introduced.
- Session timeout is 30 minutes of inactivity. Login does not replace the browser/session identity. A newly opened external/UTM-tagged document starts a new analytics session even when another tab still has an active session; ordinary internal tabs reuse the active first-party session.

## Product event contract

Browser-accepted events:

- view_product
- impression_card_product
- click_card_product
- click_outbound_product
- intent_share_product
- success_copy_share_product
- success_native_share_product

Commercial state transitions such as save/support/follow/vote are **not** accepted from the public analytics endpoint. They are written by the server only after the business mutation succeeds.

A valid product view:

1. is emitted only after the product document is visible;
2. has a stable eventId for retries of the same attempt;
3. has a pageViewId for the visible page instance;
4. must not be created merely by SSR, prefetch, React re-render, or a hidden tab.

Card impression v1 requires at least 50% visibility for at least one second. A click may exist without a qualifying impression; analytics must not fabricate the impression.

## Acquisition and discovery

Acquisition (entry to Rawag) and product discovery (placement inside Rawag) are separate dimensions.

Acquisition channels:

- search
- social
- referral
- campaign
- direct_or_unknown

Missing referrer and missing UTM is direct_or_unknown, never fabricated as organic.

Supported discovery placements:

- direct
- home
- products
- search
- category
- related
- maker
- sponsored
- unknown

UTM fields and referrer hostname are sanitized and length-limited. Full query strings, tokens, email addresses, phone numbers, and arbitrary search text must not be copied into analytics metadata.

Discovery context is destination-specific and short-lived. Stale internal clicks must not be attached to a later direct product visit.

## Product route inventory and instrumentation map

| Journey | Required v1 behavior |
| --- | --- |
| Direct/external entry to /products/[slug] | Create/continue analytics session and emit visible view_product. |
| Home product card -> product | Record explicit home discovery and card click/impression where the card is instrumented. |
| /products listing -> product | Record products discovery and card click/impression. |
| Search result -> product | Record search discovery and card click/impression. |
| Category surface -> product | Record category discovery and card click/impression. |
| Maker profile -> product | Record maker discovery and card click/impression. |
| Related product -> product | Record related discovery; click is a card click, not an outbound click. |
| Sponsored product -> product | Record qualifying impression/click with verified promotionOrderId; promotion accounting remains separate from product page views. |
| Product primary/demo/site CTA | Emit click_outbound_product with an allow-listed targetKind. |
| Product share UI | Record share intent, then record copy/native success only after the browser API succeeds. |
| save/support/follow/vote | Business endpoint mutates state and appends product interaction history in the same DB transaction. |

Generic AnalyticsTracker continues to serve non-product domains; product page views use the dedicated product contract.

## Interaction state and history

EntityInteraction remains the current active-state table for compatibility. Product rows additionally carry productId.

ProductInteractionEvent is append-only history. A follow -> unfollow -> follow sequence produces:

- two added events,
- one removed event,
- one active follow row.

requestId identifies a business command. Repeating the same command must not toggle state again. Client responses from stale commands must not overwrite a newer local state.

During the compatibility period, legacy slug consumers remain readable. On a product slug rename, legacy product interaction slugs must be synchronized in the same product-update transaction while productId remains unchanged.

## Metrics

- **Valid views:** accepted view_product events in the range.
- **Unique visitors:** distinct valid anonymousId values in the product/range. This approximates browsers, not people.
- **Sessions:** distinct sessionId values with a valid product view in the range.
- **Card impressions:** qualifying impression_card_product events.
- **Card clicks:** click_card_product events.
- **Card CTR:** qualifying exposures with a click / qualifying exposures.
- **Outbound clicks:** click_outbound_product.
- **Session outbound rate:** viewed sessions with at least one outbound click / viewed sessions.
- **Active interactions:** current EntityInteraction inventory.
- **Interaction adds/removes:** successful transitions from ProductInteractionEvent.
- **Net follows:** follow adds minus follow removes in the range.
- **Growth:** current range minus previous equal range divided by previous range when comparison is valid.

Growth states:

- new: product is newly published in the current range or previous complete value is zero while current is positive.
- unchanged: both comparable values are zero.
- comparable: a real percentage is defined.
- insufficient: the previous range is not covered by valid analytics history.

Never show a fabricated percentage when previous coverage is missing.

## Coverage and health metadata

Admin report payloads carry at least:

- timezone;
- current and comparison ranges;
- dataStartAt;
- last received event time;
- last aggregation time when aggregation exists;
- coverage state.

0 and no_data are different states. A pipeline outage or aggregation lag must not be rendered as a trustworthy zero.

## RBAC

- view.analytics.products: summary/list/source/product-performance analytics.
- view.audience.products: identified interaction audience/history.
- Audience APIs additionally require the existing user-view permission.

Expected role behavior:

| Role | Product analytics | Identified audience |
| --- | --- | --- |
| super admin | yes | yes |
| admin | yes | only when user-view + audience permission are present |
| ادمین محتوا | yes | no by default |
| تحلیل‌گر | yes | yes |
| ordinary user / product owner user session | no | no |

Authorization is enforced server-side. Hiding a tab is not an access control.

## Schema and migration plan

Migration order:

1. Add product analytics tables and optional EntityInteraction.productId.
2. Backfill product interaction productId from the current slug without inventing historical events.
3. Report unresolved/orphan product interaction rows; do not delete them automatically.
4. Add/verify the product active-state uniqueness rule on (userId, productId, type) for product rows.
5. Keep legacy slug reads/writes compatible during the transition.
6. Run migration and compatibility checks on a non-production PostgreSQL environment.
7. Only after verification, enable ingestion and admin reporting independently.
8. Remove legacy compatibility paths in a later release, not this migration.

Raw event tables are additive and are not dropped during rollback. The first rollback mechanism is feature disable + compatible code rollback.

## Aggregation contract

ProductAnalyticsDaily is for additive daily counters. Aggregation must be idempotent: re-running the same bucket cannot double counts.

Unique visitors are not calculated by summing daily unique values. Sources and audience detail remain queryable from raw events/history unless a later measured need justifies additional aggregates.

Aggregation/backfill jobs must expose a checkpoint/watermark or deterministic bucket rebuild strategy and publish their last successful time/lag to report metadata.

The v1 daily worker rebuilds complete Asia/Tehran day buckets deterministically from raw accepted product events plus committed ProductInteractionEvent rows. The product-list range scans have a global accepted-event/time index, while scheduled publishing uses a migration-owned expression index over the normalized metadata scheduledApprovalAt value so due work does not depend on opening or scanning the admin list. It persists a date cursor in the existing daily-maintenance checkpoint, processes a bounded number of complete days per run, and can safely rebuild the same day after retry without double-counting. The current local day is never placed into ProductAnalyticsDaily; live/current-day reporting continues to read raw events so aggregate and raw windows do not overlap.

## Retention policy

- Raw ProductAnalyticsEvent and ProductInteractionEvent retention target is **400 days** so 90-day comparisons have enough history plus operational buffer.
- ProductAnalyticsDaily retention target is **730 days**.
- v1 does **not** automatically delete analytics rows. Destructive retention cleanup remains disabled until a separate approved release explicitly enables and verifies it.
- If retention is reduced later, report range limits and exact-unique semantics must be updated before deletion is enabled.

## Feature controls

Ingestion and admin reporting are separate controls. A release may collect while the admin UI is disabled. If reporting schema is unavailable, APIs must fail clearly rather than return synthetic zeros.

Production enablement requires the staging migration and smoke checks in the release checklist.

## Phase gates

Phase 0 is complete when this contract, route map, role matrix, migration/cutover decisions, and current baseline are recorded.

Phase 1 requires persisted real browser events, verified attribution, stable product IDs, interaction history, idempotent commands, compatibility across slug changes, collection error visibility, and database-backed tests.

Phase 2 requires the real admin list to support scalable server search/filter/sort/pagination, recoverable URL state, summary metrics, management operations, and the scheduled-publication path independent from opening the list.

Phase 3 requires product performance, sources, identified interaction/history, and reaction/discussion reporting to use real APIs with pagination and correct RBAC.

Phase 4 requires equal-range comparison, new/insufficient/partial-data behavior, exact range/timezone display, and health/coverage reporting.

Phase 5 requires PostgreSQL integration tests, the documented browser scenarios, migration/backfill evidence, 10k-product scale tests, query plans/performance measurements, visual RTL/mobile checks, smoke tests, flags, and rollback instructions.

## Release safety

Do not run production migration, merge to the production branch, or deploy production solely because this document exists. Prepare evidence first and use the explicit release authorization of the active session.


## Historical coverage contract

Current ingestion health and historical report completeness are separate concepts.

- `product_analytics_ingestion_stats` remains a rolling operational signal.
- `product_analytics_coverage_incidents` is the durable history of browser-event collection gaps and uncertainty.
- Each incident stores a scope, reason, lower-bound start, optional upper-bound start, optional end, timestamp precision, certainty, source/evidence, and whether it currently invalidates coverage.
- Browser-event incidents do **not** automatically invalidate server-side interaction history. Interaction coverage is computed independently from the first real interaction-history row; `unchanged` command receipts are excluded.
- A later accepted browser event may close the current incident for the `browser_events` scope, but the incident row remains historical evidence. It is never deleted merely because collection recovered.
- An incident is removed from coverage only after a real backfill/recovery process records evidence and marks it `backfilled`; the row itself remains.
- Five-minute ingestion buckets are not presented as exact failure timestamps. For bucket-derived incidents, `startedAt` is the conservative bucket lower bound and `startUpperBoundAt` carries the latest observed bound.
- Report coverage is calculated by interval overlap for the selected range and comparison range independently. A partial day keeps observed values but missing values are `null`, never fabricated zero.
- Growth/decline is eligible only when both browser-event periods are complete and product lifetime is comparable.

### Current-health policy

Current health compares accepted/error signals using the same timestamp semantics (`lastSeenAt`). A later accepted signal can restore current health for the browser-ingestion path. This is deliberately different from historical coverage: closing the current incident does not erase the earlier gap.

A single accepted signal is treated as recovery evidence only for the same `browser_events` ingestion scope. It does not prove unrelated collection paths healthy.

### Full database outage limitation

If the application cannot write to PostgreSQL at all, it may be impossible to persist an ingestion-error stat or coverage incident in that same database. Absence of traffic alone is not treated as proof of outage. External monitoring/operator evidence can be recorded later with the guarded coverage-maintenance command and an explicit precision/certainty. The system does not claim to detect every full database outage automatically.

## Product interaction and share reporting

For `follow`, `save`, `support`, and `vote`, detail reporting separates:

- adds in the selected range;
- removes in the selected range;
- unique users who added;
- unique users who removed;
- net change (`adds - removes`);
- current active inventory.

`transition='unchanged'` is an idempotency receipt only. It is excluded from action counts, unique-action users, conversion metrics, aggregation, and interaction charts.

Share reporting uses the existing browser event contract:

- `intent_share_product`: user started a share action;
- `success_copy_share_product`: clipboard write resolved successfully;
- `success_native_share_product`: Web Share API resolved successfully.

Opening a social-network link is intent only and is never presented as proof that content was actually published.
