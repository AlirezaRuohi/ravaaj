# Rawag Plus V2 — Phase 2 workspace and feedback audit
Date: 2026-10-12. Branch: `feat/rawag-plus-v2-phase2-workspace-media-20261012`.

## Catalog-aligned Phase 2
- `free` / `discover`: 1 managing member including owner, 30 MiB per published content, 500 MiB workspace media.
- `growth`: 3 managing members, 60 MiB per content, 1024 MiB workspace.
- `peak`: 5 managing members, 90 MiB per content, 2048 MiB workspace.
- `discover` is an account entitlement only and must never silently grant extra workspace capacity.
- Do not delete content or members after expiry/downgrade. For over-limit workspaces, block only new increases and provide usage warnings.

## Code delivered in this PR
1. **Seat and storage enforcement:** `getEffectiveWorkspaceLimitsInTransaction` integrates effective V2 grants into existing transactional member and storage quota checks, using the existing advisory locks at mutation sites.
2. **Per-content media and generated variants:** The media-asset upsert transaction, already serialized on the workspace-storage lock, enforces cumulative media file + generated poster/thumbnail bytes for `product`, `need` and `campaign`. The additive `variantBytes` column tracks new generated variants while retaining `size` as the true primary-file size. Replacements preserve unchanged historical media if a plan is downgraded.
3. **Usage:** `GET /api/me/revenue/plus-v2/usage` is private, permission-checked and provides usage, limits, V2 plan status and overage. A responsive member page is available at `/me/revenue/plus-v2`.
4. **Up to four reaction choices:** An additive migration installs `plus_v2_feedback_configs` and `plus_v2_feedback_entries`. Configuration requires a managing role, active V2 `growth` or `peak`, and a published product/need/campaign linked to the same workspace. Choice labels are validated and cannot silently change after receiving responses.
5. **Feedback collection:** the public reaction panel is opt-in and visible only while the V2 grant is effective, with authenticated, rate-limited, same-origin and transactional response submission. Every user has one updateable response per form, with a label snapshot.
6. **Reporting:** authorized manager CSV includes the selected reaction, optional feedback text and date, with spreadsheet-formula neutralization and a finite page limit. User identities are not exposed.
7. **Advanced analytics:** the existing maker analytics/export pipeline can honor a valid workspace V2 growth/peak grant when the feature flag is on. Old `pro` behavior remains unchanged.
8. **Badge:** only effective V2 growth/peak workspace subscriptions add workspace public badges. A team subscription does not grant personal badge status to unrelated team members.

## Explicitly inactive until verified
- `RAWAG_PLUS_V2_QUOTAS_ENABLED` and `RAWAG_PLUS_V2_FEATURES_ENABLED` default off; both must stay off on production until the prerequisites are met.
- This PR contains **no successful payment provider**, no production price data and no live sales.
- No production migration was executed. The new feedback migration, previous V2 billing migrations and `btree_gist` constraint must all be rehearsed on a restored staging snapshot first.

## Remaining acceptance tests
- Real feedback concurrency now passes on isolated PostgreSQL (see checkpoint below). Workspace invitation and upload concurrency still require tests through their actual mutation paths.
- Validate downgrade from peak to free with 5 members and >500 MiB already stored: existing data remains accessible, new capacity-raising requests are rejected.
- New uploads now persist generated video poster/thumbnail byte sizes in `media_assets.variantBytes`, counted inside workspace and content quotas without changing canonical `size`; verify provider totals and reconcile pre-migration historical assets, which default to zero rather than inferred sizes.
- Check moderation policies and privacy-retention for free-text responses on public entities; do not publicly reveal raw user comments without moderation.
- Verify exact metadata ownership for legacy content with `ownerWorkspaceId=null` before enabling feedback on migrated legacy content.
- Cross-device UI/RTL/keyboard tests, full badge asset/design review, CSV/download replay, and restore/rollback rehearsal.
- Phase 1 live checkout and reconciliation remains incomplete and is a release blocker.

**Conclusion:** The Phase 2 feature-flagged implementation is reviewable, but the phase cannot honestly be marked production-accepted until the remaining database, media-variant, moderation and cross-device checks pass.


## Feedback correction and PostgreSQL evidence — 2026-10-12

See `docs/rawag-plus-v2-automation-progress.md` for the complete catalog matrix and precise continuation point. Feedback now accepts 1–4 distinct choices with an additive CHECK-constraint migration, validates indices against actual configured choices, retries Serializable P2034 conflicts and rechecks manager permission within the write transaction. The UI can add/remove choices and locks their meanings after responses.

Actual verification: 18 scoped unit/contract tests passed; 10 integration tests passed with no skips on isolated PostgreSQL 18.4 / Prisma 6.19.3 / Node 24.21.0. These include concurrent visitors, same-user updates, concurrent form creation, product/need/campaign read/write, unauthorized managers, expired entitlement, private text and preservation of history. The constraint rehearsal retained an existing four-choice form and response. This is not a full migration-chain or restored-backup rehearsal. Preview browser/RTL acceptance, moderation/retention, workspace/media concurrency and expanded analytics remain open. Phase 2 is not complete.
