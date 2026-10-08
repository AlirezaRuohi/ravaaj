# Rawag public identity + dashboard operation feedback — coverage audit

Date: 2026-10-08 · Scope: `feat/public-identity-dashboard-feedback`

**Status key:** Implemented = code changed on feature branch; Existing = behavior already present but not broadly rewritten; Partial = only selected operations addressed; Unverified = no authenticated/browser or isolated DB runtime proof. No row means production is deployed.

| Area | Explicit action | Endpoint/result contract | Prior UI/failure behavior | Result owner on branch | Status |
|---|---|---|---|---|---|
| Personal public identity | GET, edit/save visibility, headline, name & avatar | `GET/PATCH /api/me/public-profile`; 409 `USERNAME_REQUIRED` / `DISPLAY_NAME_REQUIRED`, 400 `INVALID_PORTFOLIO` | Warning and save status scrolled out of sight; preview omitted headline | New three-tab editor + global Toast; inline field errors | Implemented; DB-backed runtime unverified |
| Username registration and return | Save account username | `POST /api/auth/profile`; requires server-confirmed username | Publish gating appeared only after form edit | Account profile panel + public editor returnTo/session draft | Implemented; navigation not browser-tested |
| Personal team memberships | Consent show/hide | `PATCH /api/me/team-memberships`; HTTP failure message | Only local message | Team memberships panel + global Toast | Implemented |
| Independent identity/team visibility | Show/hide team membership | `PATCH /api/me/team-members/[id]`; HTTP status + body | Failure could be silent | `OwnTeamVisibility` + global Toast | Implemented for this path; other independent identity mutations not comprehensively audited |
| Ownership transfer | Transfer content | `POST /api/me/workspaces/ownership-transfer`; `ok=true` | Inline result below a long form | Ownership panel + global Toast; local details preserved | Implemented |
| Product management | Edit/delete, submit for review | `PATCH/DELETE /api/products/[slug]`; `POST /api/products` | Edit modal could disappear before confirmation; generic internet error | Dashboard panel / ProductSubmitForm; confirm result before mutation | Implemented for selected paths; media edge cases partially audited |
| Need management | Edit/delete, submit for review | `PATCH/DELETE /api/needs/[slug]`; `POST /api/needs` | Generic errors, modal closed; local submission status | Dashboard panel / NeedSubmitForm + Toast | Implemented for selected paths |
| Campaigns and ideas | Submit/update | Multiple campaign endpoints | Preexisting local/Toast feedback | Existing UI | Partial: unchanged flows require end-to-end review |
| Tickets and conversations | Send/delete | `/api/me/support`, discussion endpoints | Mixed Toaster/local errors | Existing UI | Partial: unchanged flows require end-to-end review |
| Supports, saves, follows | Remove interaction | `POST /api/interactions` with `desiredState:false`; require `active:false` | Optimistic deletion before checking HTTP, empty catch | Two dashboard interaction hooks + global Toast | Implemented |
| Launch reminders | Cancel reminder | `DELETE /api/launch-reminders?launchKey=...`; require `ok:true` | Optimistic deletion with swallowed failure | Dashboard interaction hooks + global Toast | Implemented |
| Payments, receipts, wallet, revenue | Manual payment action and resulting status | Payment and revenue endpoints | Mixed status/redirect UI | Existing UI | Partial: unchanged; no claim of payment confirmation |
| Product growth tools | Add, update, remove | `POST/PATCH/DELETE /api/me/products/[slug]/growth`; HTTP and `ok` | Errors shown only near form | GrowthToolsClient + global Toast | Implemented for explicit requests |
| Notification preferences | Save, conflict (etag) | Save endpoint; 409 `PREFERENCE_CONFLICT` | Inline feedback/rollback | NotificationSettingsV2Panel + global Toast | Implemented |
| Push devices | Enable, revoke, send test | Push device endpoints; HTTP status | Inline feedback only | PushDeviceManager + global Toast (admin inline feedback retained) | Implemented |
| Account, address, export | Explicit account operations | Account profile and other endpoints | Preexisting Toast/local states | Existing UI + return path changes | Partial: broader operations not fully audited |
| Read-only activity/recent panels | Background GET | Per-panel GET, retry affordance | Mixed blank states | Load/retry on interaction and team-visibility views | Partial; background loads intentionally do not Toast |

## Compatibility and release controls
- Additive column `portfolioLinks JSONB` on `user_public_profiles` with backfill of an existing non-empty `portfolioUrl` into `[{ id: "legacy", title: "", url }]`.
- New API contract uses explicit arrays; explicit `[]` remains empty. Old payloads containing `portfolioUrl` update the first item rather than deleting newer additional items.
- Public person read path selects only safe public profile fields. The unrelated maker/team `portfolioUrl` is left unchanged.
- PostgreSQL migration on a dedicated old/new fixture, real account flows, email, screenshot runs and Production runtime remain **unverified** until passing CI and review. PR is intentionally a draft.

## Verification
- Required: Vercel preview release gates; GitHub Actions PostgreSQL 16 migration and integration; Playwright desktop/mobile 320/375/390/768/1024/1440 and 200% zoom; authenticated public person before/after save; compare zero/one/multiple portfolio links and social URLs; toast in direct nested routes; regressions around pending/approved/rejected.
- Do not promote to Production until CI + schema migration backup/rehearsal and runtime smoke are verified.

## Incremental code changes — 2026-10-08

Commit series after initial PR: `8501358` → `46fb3b5` → `0607d4f` → `0faa6d1` (the next commit adds contract checks).

| Area | Change on branch | Evidence level |
|---|---|---|
| Public editor recovery | Retry uses current workspace key; toast hover/focus timing uses monotonic clock | Source review and added static release contracts |
| Campaign manager | Remove campaign only following positive server response; preserve dialog and list on failure | Source review and static contract; authenticated runtime pending |
| Product and campaign discussions | Surface HTTP/application errors, preserve reply draft and deletion confirmation until success | Source review and static contract; backend scenarios pending |
| Campaign progress updates | Require returned update before showing success, preserve draft on failure | Source review |
| Workspace membership access | Explicit mutation feedback for invite, role, revoke and resend; GET stays quiet | Source review and static contract |
| Wallet top-up and revenue promotion | Inform user that opening the payment gateway does not establish paid status; error feedback | Source review and static contract; payment runtime pending |
| Account data export | Provide fixed-viewport feedback following successful file creation and on error | Source review and static contract |
| Product owner order actions | Save/stop operation feedback, stop remains a request pending review | Source review and static contract |
| Notification center | Show error for mark-read failure, success/error for mark-all operation | Source review |
| Idea and campaign forms | Check explicit `ok=false` and describe submission as awaiting review | Source review and static contract |

**Known incomplete items:** End-to-end coverage of user support tickets, payment receipts/refunds, every account/address mutation, campaign community stage/order editing, auto-save edge cases, and general read-only retry/error states is not independently validated. UI screenshot matrix and keyboard/screen-reader runtime are not produced by source inspection. PostgreSQL fixture and backup/restore rehearsal are not yet run against an isolated database in this change series; Production database must not be used for tests.

**Release decision:** A Vercel `READY` preview confirms its configured application build gate, not a completed PostgreSQL migration, logged-in browser workflow, screenshot capture, or successful GitHub Actions. Keep PR draft and Production unchanged until the remaining operational gates are verified.

### Ticket and notification follow-up
- Ticket creation, close and reply now distinguish request-level failure from success; closing the ticket no longer changes the list before confirmation. Thread GET failures still need an independently verified retry/error state.
- Notification read/unread mutations now apply local changes only after the server confirms success; a failed mutation no longer rolls back an entire concurrent notification-list snapshot. GET polling/navigation behavior remains unchanged.
- These changes are code-reviewed, with source contract assertions; authenticated end-to-end behavior remains unverified.

## Continuation of previously partial sections — 2026-10-08

- **Campaign owner content:** Roadmap, progress updates and FAQ mutations now wait for successful server responses before local remove/reorder. The editor preserves unsaved fields on a failed save. The three GET views expose their own failed-load states and Retry instead of an empty list.
- **Wallet and receipts:** Server HTTP failure is no longer interpreted as an empty transaction list or zero balance; Retry performs a new request without a noisy background toast. Gateway redirect continues to be described as a pending payment, not a completed charge.
- **Supported campaigns and activity:** Failed dashboard reads now surface a retryable error. Recent activity retains its previous counters after failed refresh instead of replacing them with fabricated zeroes.
- **Account address:** API-confirmed save is required; address and postal code show inline, ARIA-associated validation errors and focus the invalid field. The existing single-address canonical data model is unchanged.
- **Evidence:** Source contract tests were added to `lib/release/dashboard-public-identity-contract.test.mjs`. Once the final Vercel preview is READY, its gate confirms lint, typecheck, source/unit suite and Next build, but not an authenticated end-to-end browser run.
- **Unverified:** Receipt/payment gateway outcomes with a real account, all administrator/community moderation mutations, full page-by-page accessibility and screenshot matrix, integration against isolated PostgreSQL, backup/restore rehearsal.

### Final community and receipt hardening
- Community discussions: Edit, delete and like updates now change local state only after the API has acknowledged the operation; reports and discussion open/close transitions also have explicit errors and fixed viewport feedback. The initial discussion list distinguishes a failed GET from an empty thread and offers Retry.
- Receipt status labels: Only explicit `completed` / `success` are described as completed. Unknown values no longer become a falsely successful payment.
- Source-release contracts added. Live payment sandbox, authenticated interactive checks and screenshots remain separate pending acceptance items.

### Campaign dashboard list
- The owner campaign list now differentiates failed GET from no campaigns, surfaces Retry, uses loading placeholders instead of early zero metrics, and holds the deletion confirmation dialog during the actual DELETE request.

### Need discussions in the main dashboard
- The separate need/entity discussion panel previously discarded GET failures and gave generic messages for failed replies/deletes. It now shows an explicit load error + Retry, preserves the unsent reply, retains delete confirmation on failure and only mutates local data after server confirmation.

## Additional QA work completed after the dashboard feedback fixes
- On 2026-10-08 a clean isolated PostgreSQL 18.6 database successfully accepted all 80 ordered project migration SQL scripts, including the additive `portfolioLinks` migration.
- Before migration #80, genuine `users` and `user_public_profiles` tables were seeded with three representative legacy URL cases. Tests for null/blank/legacy, explicit empty, two links and rerunning SQL passed.
- A complete `pg_dump` / `pg_restore` into a separate QA database passed (91 tables, 1038 constraints, three fixture users and profiles). The original Rawag `verify-database-backup.ts` also passed on the isolated schema.
- The authenticated browser Playwright QA runner has been added but cannot legitimately be marked passed until an isolated app plus signed-in QA storage states is available. No real screenshots were captured in this change series.
- Production has not been migrated or deployed by these QA actions. See `docs/dashboard-public-identity-postgresql-qa-20261008.md` for evidence and remaining limits.
