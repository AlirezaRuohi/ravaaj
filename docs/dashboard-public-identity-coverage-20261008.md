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
