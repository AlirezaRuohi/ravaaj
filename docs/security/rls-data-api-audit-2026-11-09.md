# Ravaaj database security audit — RLS and Data API baseline

**Audit date:** 2026-11-09  
**Repository:** `AlirezaRuohi/rawag`, base branch `master`  
**Supabase project:** `supabase-coffee-island` (`gwsamcgoxpszwkfhfbzk`)  
**Database:** PostgreSQL 17.6.1.141, region `us-east-1`  
**Mode:** Read-only metadata audit. No DDL, grants, policies, data writes, or production deployments were performed.

## Executive finding

The Supabase Security Advisor finding is confirmed against the live database:

- 98 ordinary/partitioned tables exist in `public`.
- 95 tables have RLS disabled.
- 3 tables have RLS enabled but have no policies.
- There are 0 policies in `public`.
- None of the 98 tables has FORCE ROW LEVEL SECURITY enabled.
- **All 98 tables** grant `anon` and `authenticated` SELECT, INSERT, UPDATE and DELETE. On the 3 already-RLS-enabled tables, the absence of policies currently produces default-deny, but the grants remain unnecessary.
- All 98 tables are owned by `postgres`; both `postgres` and `service_role` have `BYPASSRLS`.
- The `anon` and `authenticated` roles have USAGE on schema `public`.
- The three tables already protected by default-deny RLS are `user_password_credentials`, `password_reset_requests`, and `password_history`.

This proves an excessive database/API permission configuration. It does **not** prove that an attacker has accessed or changed data.

## Important architecture decision

The inspected application uses its own identity/session system:

- User identity is stored in Prisma's `public.users` table.
- User sessions are opaque Redis-backed sessions resolved by `lib/auth/session.ts`.
- Admin sessions are separate Redis-backed sessions resolved by `lib/auth/admin-auth.ts`.
- Application database access in the inspected paths uses Prisma and server Route Handlers.
- `prisma/schema.prisma` connects with `DATABASE_URL` and `DIRECT_URL`.
- `package.json` does not declare `@supabase/supabase-js` or `@supabase/ssr`.
- `scripts/validate-production-env.mjs` requires the Postgres URLs and Redis session settings; it does not require Supabase Auth client credentials.
- Supabase `auth.users` reported zero rows in the metadata listing.

Therefore, do not write generic `auth.uid() = userId` policies for this application. The app's Redis session identity is not automatically available as a Supabase Auth JWT claim. Such policies would not correctly represent Ravaaj's current authorization model.

**Proposed immediate boundary:** remove direct `anon`/`authenticated` Data API access to internal `public` tables, enable RLS with default-deny semantics, and keep intended application access on the trusted server-side Prisma path. This is conditional on the final runtime-connection and external-consumer checks in Phase 2 below.

## Database permission findings

### Existing table grants

For every table with RLS disabled, both `anon` and `authenticated` currently have:

- SELECT
- INSERT
- UPDATE
- DELETE

The same table ACLs also include `service_role`. The `service_role` and `postgres` database roles have `BYPASSRLS`; `supabase_admin` is a superuser and also bypasses RLS. `anon` and `authenticated` do not.

### Default privileges for future objects

The default ACL catalog shows that both object-creating roles `postgres` and `supabase_admin` automatically grant the following privileges to `anon` and `authenticated` for objects created in `public`:

| Future object | Default privileges |
| --- | --- |
| Tables | DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| Sequences | SELECT, UPDATE, USAGE |
| Functions | EXECUTE |

This means fixing only the current 95 tables would leave a regression path for newly created objects. The future-object defaults must be addressed for both creator roles, after verifying the actual migration/DDL owner.

### Other catalog observations

- No views or materialized views were found in `public`.
- Six user-defined triggers were found. Their trigger functions are not SECURITY DEFINER.
- No SECURITY DEFINER functions were found among the inspected `public` functions.
- Four functions have mutable `search_path` warnings: `normalize_search_text`, `prevent_legacy_user_credit_write`, `prevent_payment_allocation_mutation`, and `prevent_wallet_transaction_mutation`. These are separate follow-up findings; do not mix their remediation into the first RLS rollout without testing.
- No sequence objects currently exist in `public`, but default sequence privileges are still permissive.
- A read-only `pg_stat_activity` snapshot did not identify a Prisma/application connection. The visible sessions were Supavisor/PostgREST and Supabase management, exporter, cron and network-extension processes. The SQL audit connection itself runs as `postgres`; that is **not** evidence of the Production Prisma runtime role.
- The last-24-hour unified log query surfaced `supavisor_logs`, `postgres_logs` and `pgbouncer_logs`; no Data API/edge log source was returned. Supavisor events showed `postgres` connections labelled `Supavisor` and a small number of `pgAdmin` connections, but no identifiable Prisma/Next.js client. This is not proof that the Data API has no external consumer; request logging may be unavailable or incomplete. The runtime role and any external Data API consumers remain explicit Phase 2 verification items.
- Prisma migration ledger: 88 records, 87 applied, 1 rolled back, 0 unfinished. The repository contains 87 Prisma migration SQL files; this is consistent with the current ledger.

## Table-by-table access inventory

The row counts below are the values returned by the Supabase table metadata listing. Sensitive-column hints are **column names only**; no user row contents were queried.

**Global target for every row below:** no direct `anon` or `authenticated` Data API access. User-facing reads and writes remain mediated by the application's server routes. The access family describes the server-side authorization that must be preserved; it is not a grant to expose the table directly.

| Table | Prisma model | Reported rows | Current RLS | Server-side access family | Sensitive-column hints |
| --- | --- | ---: | --- | --- | --- |
| `_prisma_migrations` | — | 88 | OFF | Migration metadata | — |
| `admin_audit_logs` | AdminAuditLog | 2865 | OFF | Admin-only — RBAC | `actorEmail`, `ipAddress`, `hash`, `previousHash` |
| `admin_records` | AdminRecord | 191 | OFF | Admin-only — RBAC | — |
| `admin_sessions` | AdminSession | 127 | OFF | Admin-only — RBAC | `ipAddress` |
| `admin_users` | AdminUser | 4 | OFF | Admin-only — RBAC | `email`, `passwordHash`, `mustChangePassword` |
| `analytics_events` | AnalyticsEvent | 198 | OFF | Analytics — owner/admin/worker | `sessionKey` |
| `b2b_insight_products` | B2BInsightProduct | 0 | OFF | Public content — server-mediated | `description` |
| `b2b_purchases` | B2BPurchase | 0 | OFF | Workspace — membership-scoped | — |
| `background_jobs` | BackgroundJob | 691 | OFF | Worker/internal — service-only | `dedupeKey` |
| `billing_profiles` | BillingProfile | 0 | OFF | Workspace — membership-scoped | `billingAddress`, `financeEmail` |
| `campaign_faqs` | CampaignFaq | 0 | OFF | Public content — server-mediated | — |
| `campaign_media` | CampaignMedia | 2 | OFF | Public content — server-mediated | — |
| `campaign_orders` | CampaignOrder | 1 | OFF | User/account — session-scoped | `amount`, `hideAmount`, `recipientName`, `recipientPhone`, `shippingAddress`, `rewardDescription`, `rewardAmount`, `rewardRequiresShipping`, `rewardAddressRequired`, `shippingProvince`, `shippingCity`, `rewardShippingCost` |
| `campaign_rewards` | CampaignReward | 1 | OFF | Public content — server-mediated | `description`, `amount`, `requiresShipping`, `addressRequired`, `shippingCost` |
| `campaign_roadmap_items` | CampaignRoadmapItem | 0 | OFF | Public content — server-mediated | `description` |
| `campaign_settlements` | CampaignSettlement | 2 | OFF | Finance/payment — owner/admin/worker | `grossAmount`, `feeAmount`, `netAmount`, `refundedAmount`, `shippingAmount`, `payoutAmount`, `refundedShippingAmount`, `paidAmount`, `recoveryAmount`, `destinationIban`, `destinationAccountHolder`, `payoutAccountId` |
| `campaign_stop_requests` | CampaignStopRequest | 0 | OFF | User/account — session-scoped | — |
| `campaign_updates` | CampaignUpdate | 0 | OFF | Public content — server-mediated | — |
| `campaigns` | Campaign | 2 | OFF | Public content — server-mediated | `description`, `targetAmount`, `currentAmount`, `platformFeeAmount`, `creatorNetAmount` |
| `card_transfer_config` | CardTransferConfig | 1 | OFF | Finance/payment — owner/admin/worker | `cardNumber`, `cardholderName` |
| `card_transfer_topups` | CardTransferTopup | 1 | OFF | User/account — session-scoped | `amount`, `cardNumber`, `cardholderName`, `receiptBlobPath`, `receiptHash`, `receiptType`, `receiptSize` |
| `communication_deliveries` | CommunicationDelivery | 0 | OFF | Worker/internal — service-only | — |
| `contact_messages` | ContactMessage | 1 | OFF | Admin-only — RBAC | — |
| `creators` | Creator | 6 | OFF | Public content — server-mediated | — |
| `cron_runs` | CronRun | 90 | OFF | Worker/internal — service-only | — |
| `discussion_replies` | DiscussionReply | 0 | OFF | Public content — server-mediated | — |
| `discussion_reports` | DiscussionReport | 0 | OFF | User/account — session-scoped | — |
| `discussions` | Discussion | 2 | OFF | Public content — server-mediated | — |
| `entity_interactions` | EntityInteraction | 32 | OFF | User/account — session-scoped | — |
| `growth_feedback_forms` | GrowthFeedbackForm | 0 | OFF | Workspace — membership-scoped | — |
| `growth_feedback_responses` | GrowthFeedbackResponse | 0 | OFF | User/account — session-scoped | — |
| `launch_reminders` | LaunchReminder | 0 | OFF | Worker/internal — service-only | `launchKey`, `phone`, `phoneVerifiedAt` |
| `maintenance_checkpoints` | MaintenanceCheckpoint | 1 | OFF | Worker/internal — service-only | — |
| `media_assets` | MediaAsset | 81 | OFF | Media — owner/admin/worker | `uploadSessionId` |
| `media_metric_events` | MediaMetricEvent | 216 | OFF | Media — owner/admin/worker | `ipHash`, `sessionId` |
| `media_processing_jobs` | MediaProcessingJob | 2 | OFF | Media — owner/admin/worker | `sessionId` |
| `media_quota_ledger` | MediaQuotaLedger | 86 | OFF | Media — owner/admin/worker | `reservationKey`, `sessionId`, `ipHash` |
| `media_runtime_config` | MediaRuntimeConfig | 1 | OFF | Media — owner/admin/worker | `key`, `newAccountDailyFiles` |
| `media_upload_sessions` | MediaUploadSession | 86 | OFF | Media — owner/admin/worker | — |
| `need_demand_signals` | NeedDemandSignal | 1 | OFF | User/account — session-scoped | `amount` |
| `needs` | Need | 4 | OFF | Public content — server-mediated | `description`, `collectedAmount`, `submissionKey`, `submissionPayloadHash` |
| `newsletter_subscribers` | NewsletterSubscriber | 0 | OFF | Worker/internal — service-only | `email`, `confirmTokenHash`, `unsubscribeTokenHash` |
| `notification_deliveries` | NotificationDelivery | 837 | OFF | Worker/internal — service-only | `recipientKey`, `recipientType`, `destinationKey`, `pushSubscriptionId`, `skipReason` |
| `notification_email_suppressions` | NotificationEmailSuppression | 0 | OFF | Worker/internal — service-only | `destinationHash` |
| `notification_events` | NotificationEvent | 148 | OFF | Worker/internal — service-only | `eventKey` |
| `notification_policies` | NotificationPolicy | 1 | OFF | Admin-only — RBAC | `key` |
| `notification_preferences` | NotificationPreference | 13 | OFF | User/account — session-scoped | `recipientKey`, `recipientType` |
| `notification_provider_events` | NotificationProviderEvent | 0 | OFF | Worker/internal — service-only | — |
| `notifications` | Notification | 207 | OFF | User/account — session-scoped | `dedupeKey` |
| `organization_profiles` | OrganizationProfile | 5 | OFF | Workspace — membership-scoped | — |
| `password_history` | PasswordHistory | 7 | ON — no policy | User/account — session-scoped | `passwordHash` |
| `password_reset_requests` | PasswordResetRequest | 8 | ON — no policy | User/account — session-scoped | — |
| `payment_allocations` | PaymentAllocation | 3 | OFF | Finance/payment — owner/admin/worker | `amount` |
| `payment_gateway_access` | PaymentGatewayAccess | 0 | OFF | Finance/payment — owner/admin/worker | — |
| `payment_gateway_events` | PaymentGatewayEvent | 3 | OFF | Finance/payment — owner/admin/worker | `eventKey`, `payloadHash`, `clientIp` |
| `payment_gateways` | PaymentGateway | 1 | OFF | Finance/payment — owner/admin/worker | `key`, `description` |
| `payments` | Payment | 4 | OFF | Finance/payment — owner/admin/worker | `description`, `amount`, `idempotencyKey` |
| `payout_accounts` | PayoutAccount | 2 | OFF | Workspace — membership-scoped | `iban` |
| `performance_alert_rules` | PerformanceAlertRule | 0 | OFF | Workspace — membership-scoped | — |
| `plans` | Plan | 2 | OFF | Public content — server-mediated | `key`, `description` |
| `plus_gift_grants` | PlusGiftGrant | 0 | OFF | Workspace — membership-scoped | `campaignKey` |
| `product_analytics_coverage_incidents` | ProductAnalyticsCoverageIncident | 1 | OFF | Analytics — owner/admin/worker | `sourceKey` |
| `product_analytics_coverage_problem_signals` | ProductAnalyticsCoverageProblemSignal | 1693 | OFF | Analytics — owner/admin/worker | `signalKey` |
| `product_analytics_daily` | ProductAnalyticsDaily | 12 | OFF | Analytics — owner/admin/worker | `sessions` |
| `product_analytics_events` | ProductAnalyticsEvent | 0 | OFF | Analytics — owner/admin/worker | `sessionId` |
| `product_analytics_ingestion_stats` | ProductAnalyticsIngestionStat | 633 | OFF | Analytics — owner/admin/worker | — |
| `product_analytics_view_cutovers` | ProductAnalyticsViewCutover | 0 | OFF | Analytics — owner/admin/worker | — |
| `product_analytics_view_receipts` | ProductAnalyticsViewReceipt | 0 | OFF | Analytics — owner/admin/worker | — |
| `product_interaction_events` | ProductInteractionEvent | 37 | OFF | Analytics — owner/admin/worker | `sessionId` |
| `product_special_offers` | ProductSpecialOffer | 0 | OFF | Public content — server-mediated | `description` |
| `products` | Product | 12 | OFF | Public content — server-mediated | `description`, `priceAmount` |
| `promotion_orders` | PromotionOrder | 0 | OFF | Workspace — membership-scoped | — |
| `promotion_packages` | PromotionPackage | 3 | OFF | Public content — server-mediated | `key`, `description` |
| `push_subscriptions` | PushSubscription | 2 | OFF | User/account — session-scoped | `recipientKey`, `recipientType`, `endpointHash`, `endpointEncrypted` |
| `reactions` | Reaction | 3 | OFF | Public content — server-mediated | — |
| `referral_link_signups` | ReferralLinkSignup | 0 | OFF | User/account — session-scoped | — |
| `referral_link_visits` | ReferralLinkVisit | 1 | OFF | Analytics — owner/admin/worker | `visitorHash` |
| `service_status_snapshots` | ServiceStatusSnapshot | 30 | OFF | Public content — server-mediated | — |
| `subscription_payments` | SubscriptionPayment | 0 | OFF | Workspace — membership-scoped | `subscriptionId` |
| `subscriptions` | Subscription | 0 | OFF | Workspace — membership-scoped | — |
| `support_messages` | SupportMessage | 0 | OFF | User/account — session-scoped | — |
| `support_tickets` | SupportTicket | 0 | OFF | User/account — session-scoped | — |
| `user_addresses` | UserAddress | 2 | OFF | User/account — session-scoped | `recipientName`, `recipientPhone`, `address` |
| `user_password_credentials` | UserPasswordCredential | 5 | ON — no policy | User/account — session-scoped | `passwordHash`, `mustChangePassword` |
| `user_public_profiles` | UserPublicProfile | 5 | OFF | Public content — server-mediated | `followAccountIdentity` |
| `users` | User | 35 | OFF | User/account — session-scoped | `phone`, `email`, `phoneVerifiedAt`, `emailVerifiedAt`, `address` |
| `wallet_accounts` | WalletAccount | 12 | OFF | User/account — session-scoped | `cashBalance`, `bonusBalance` |
| `wallet_reservations` | WalletReservation | 0 | OFF | User/account — session-scoped | `walletAccountId`, `cashAmount`, `bonusAmount` |
| `wallet_transactions` | WalletTransaction | 5 | OFF | User/account — session-scoped | `walletAccountId`, `amount`, `idempotencyKey`, `cashBalanceAfter`, `bonusBalanceAfter`, `description`, `affectsBalance` |
| `workspace_collaboration_delivery_attempts` | WorkspaceCollaborationDeliveryAttempt | 0 | OFF | Workspace — membership-scoped | — |
| `workspace_collaboration_invites` | WorkspaceCollaborationInvite | 0 | OFF | Workspace — membership-scoped | `email`, `phone`, `recipientKey`, `tokenHash` |
| `workspace_followers` | WorkspaceFollower | 0 | OFF | Workspace — membership-scoped | — |
| `workspace_invites` | WorkspaceInvite | 0 | OFF | Workspace — membership-scoped | `email`, `phone`, `tokenHash` |
| `workspace_members` | WorkspaceMember | 40 | OFF | Workspace — membership-scoped | — |
| `workspace_public_profiles` | WorkspacePublicProfile | 0 | OFF | Public content — server-mediated | — |
| `workspace_slug_aliases` | WorkspaceSlugAlias | 1 | OFF | Public content — server-mediated | — |
| `workspace_team_members` | WorkspaceTeamMember | 0 | OFF | Public content — server-mediated | `externalConsentTokenHash` |
| `workspaces` | Workspace | 40 | OFF | Workspace — membership-scoped | — |

## Follow-up privilege audit correction

A second read-only privilege query established that the four CRUD grants are present on **all 98 tables**, not only the 95 tables with RLS disabled. The three pre-existing RLS tables have no policies, so those three currently default-deny despite the grants.

Additional findings:
- Every public table is owned by `postgres`; `postgres` and `service_role` both bypass RLS.
- All 35 public functions are executable by `anon` and `authenticated`; 31 are owned by `supabase_admin` and 4 by `postgres`. None is SECURITY DEFINER.
- `graphql_public.graphql` exists but is not SECURITY DEFINER and currently returns an explicit “pg_graphql extension is not enabled” response. The application repository contains no direct Supabase SDK/REST/RPC use.
- The only default ACLs for the `postgres` role are scoped to `public` and `storage`; the `supabase_admin` defaults for `public` remain platform-owned. The lockdown revokes `public` schema USAGE from browser roles, so those platform-created objects are not resolvable by them.

## Recommended rollout plan

### Phase 1 — Inventory and design (this document)

- Confirm table count, RLS state, grants, policies, default ACLs, triggers, functions, views and migration ledger.
- Map all 98 tables to the current application authorization boundary.
- Identify direct Data API consumers and confirm the runtime Prisma database role before changing permissions.

### Phase 2 — Dependency and connection verification

Before any DDL:

1. Inspect every application source path for direct Supabase REST/GraphQL/RPC usage, not just package dependencies and sampled routes.
2. Verify the Production Prisma connection's actual database role without disclosing connection strings or credentials.
3. Verify whether any external integration, script, dashboard, or scheduled worker calls the Supabase Data API directly.
4. Verify whether the Data API can be disabled for this project. If no consumer needs it, disabling the Data API is the smallest exposed-surface change. If it must remain enabled, use explicit minimum grants only.
5. Confirm the exact roles that create Prisma migrations and other future `public` objects.

### Phase 3 — Prepare an isolated test migration

The candidate change must be reviewed and tested outside Production first. Expected controls:

- Revoke unnecessary `anon` and `authenticated` grants on existing `public` tables and sequences.
- Restrict `EXECUTE` on application functions to roles that actually need it; preserve required internal function/trigger behavior.
- Enable RLS on all 98 `public` tables. Leave policies absent for tables that are not intended for direct Data API access (default deny).
- Correct default privileges for both `postgres` and `supabase_admin`, after validating ownership and migration behavior.
- Do not use `FORCE ROW LEVEL SECURITY` until the Prisma connection role and owner/bypass behavior have been proven. The current application relies on server-side Prisma and custom sessions.
- Keep `service_role` and database-owner credentials server-only; never place them in `NEXT_PUBLIC_*` variables or client bundles.

### Phase 4 — Regression verification

Use isolated test accounts and assert:

- `anon` cannot read or mutate any internal table.
- `authenticated` cannot read or mutate any internal table through the Data API.
- The trusted Prisma server path still works.
- Public product/need/campaign/profile/status pages still work through their existing server routes.
- User ownership checks still hold for wallet, payments, addresses, support, notifications and workspace data.
- Workspace role checks and admin RBAC remain effective.
- Payment callbacks, campaign settlement, wallet ledger, media upload/private media, notification delivery, cron and worker paths still work.
- A newly created test table receives no unintended `anon`/`authenticated` default grants.
- A newly created test function receives no unintended public API `EXECUTE` grant.
- Supabase Security Advisor no longer reports `rls_disabled_in_public` for the target tables.

### Phase 5 — Controlled Production rollout

Only after an external backup is verified, isolated migration and regression tests pass, and a rollback plan is approved:

1. Apply the reviewed migration in a controlled window.
2. Immediately verify grants, RLS flags, default ACLs and advisor output.
3. Run the production smoke suite and inspect application logs.
4. Stop/rollback if any user-facing or operational flow regresses.

## Explicit non-actions in this audit

- Did not execute the supplied blanket RLS SQL.
- Did not revoke grants or change default privileges.
- Did not create policies.
- Did not disable the Data API.
- Did not alter functions or triggers.
- Did not read application user records, payment records, password hashes, tokens or other business data.
- Did not create, apply or deploy a database migration.

## References

- Supabase — [Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- Supabase — [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Supabase Security Advisor — [RLS disabled in public](https://supabase.com/docs/guides/database/database-linter?lint=0013_rls_disabled_in_public)
- Supabase Security Advisor — [RLS enabled without policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)


## Emergency containment implementation

The following code change has been prepared on branch `security/rls-data-api-audit-20261109`:

- Prisma migration: `20261109170000_public_data_api_lockdown`.
- Enable RLS on every current and future public application table created by the Prisma `postgres` role.
- Revoke schema USAGE from `PUBLIC`, `anon` and `authenticated`, and revoke their existing table/sequence grants. This closes direct Data API object resolution instead of trying to invent `auth.uid()` policies for Ravaaj's Redis session system.
- Preserve the server-side `postgres` and `service_role` schema access and existing table privileges.
- Revoke permissive default table/sequence/function privileges for future objects created by `postgres`. Supabase's platform-owned `supabase_admin` defaults cannot be changed by the Prisma role; the schema-usage boundary also blocks browser roles from those future objects.
- Add `scripts/verify-public-data-api-lockdown.ts`, which is run immediately after `prisma migrate deploy` during a Production Vercel build. It fails the release if RLS, browser-role denial, trusted server access, or Prisma defaults do not match the expected contract.
- Add static release regression tests in `lib/release/security-audit-phase5.test.mjs`.

**Important deployment evidence and limits:**

- Source/package inspection found no Supabase client SDK or direct REST/RPC use in the current Ravaaj repository. Vercel still has legacy Supabase environment variables configured, so this source scan cannot prove that no external consumer exists.
- All current public tables are owned by `postgres`; the live Supavisor connection logs show database connections as `postgres`. This supports the server-side RLS bypass assumption, and the new Production verifier checks the actual Prisma connection role before allowing the deployment to complete.
- The Preview deployment for this security branch was blocked by Vercel team configuration before a build ran. It was not treated as a passed Preview.
- The latest Backblaze production backup workflow was skipped, and the latest backup/restore verification workflow failed. There is no verified external restore point. This permission-only migration changes no user data and is transaction-bounded/reversible, but the broader backup/restore readiness remains an operational risk.
- At the time this audit document was updated, the migration had **not yet been applied to Production**. A successful Production deployment and post-migration verification are required before marking the finding remediated.
