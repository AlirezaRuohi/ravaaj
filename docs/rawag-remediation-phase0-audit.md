# Rawag Remediation — Phase 0 Baseline and Inventory

Date: 2026-10-02

## Purpose

This document closes remediation **Phase 0 — Baseline and inventory** against the actual repository state. It records the source HEAD, the contracts reviewed, the UI/route inventory, and a reproducible status for F01–F03.

Phase 0 completion **does not mean F01–F03 are fixed**. The Phase 0 exit criterion is that each finding is classified as open, fixed, or not reproducible with concrete evidence so later phases do not build on assumptions.

## Reference state

- Repository: `AlirezaRuohi/rawag`
- Original remediation starting commit: `ae6a6b82f30d584bc551db5472ed2093c550daa9`
- Phase 0 audit source HEAD: `a109dd97c5ac216d8f462001e6e87e43a023b137`
- Audit branch: `chore/rawag-remediation-phase0-completion-20261002`
- Remediation plan: `Rawag Complete Remediation Plan v2`
- Package manager: Yarn 1.22.22
- Runtime contract: Node 24.x / Next.js 16.2.6 / React 19.2.4 / Prisma 6.19.3

The audit source HEAD already contains the later remediation work through the dashboard overview completion. Phase 0 is therefore a retrospective baseline of the **current branch state**, not a claim that the original starting commit already had these behaviors.

## Repository instructions and release gates reviewed

No `AGENTS.md`, `.github/copilot-instructions.md`, or `CONTRIBUTING.md` exists at the audit source HEAD.

Relevant repository gates in `package.json`:

- `yarn lint:ci`
- `yarn typecheck`
- `yarn test:unit`
- `yarn test:integration`
- `yarn quality:phase5`
- `yarn quality:phase6`
- `yarn build`
- `yarn ci`
- `yarn release:gate`
- `yarn rawag-plus:preflight`
- `yarn rawag-plus:preflight:production`

Production database work remains a separate operational gate and must not be inferred from a green Preview build.

## Contracts reviewed

### Rawag Plus

Reviewed:

- `docs/rawag-plus-contract.md`
- `lib/revenue/plus-contract.ts`
- `lib/revenue/entitlements.ts`

Current contract invariants relevant to later remediation:

- Public/paid plan keys remain `free` and internal `pro` ("رواج پلاس").
- Workspace is the entitlement/quota unit.
- Workspace role, content ownership, entitlement, and quota are separate concerns.
- Plus sales are fail-closed unless `RAWAG_PLUS_SALES_ENABLED=true`.
- Effective subscription period is `currentPeriodStart <= now < currentPeriodEnd`.
- Price comes from Plan data; the UI must not invent a price.
- Downgrade must not delete user data.

### Workspace and ownership

Reviewed:

- `lib/workspaces/types.ts`
- `lib/workspaces/service.ts`

Current ownership invariants:

- Content roles: owner/admin/content.
- Finance roles: owner/admin/finance.
- Member administration: owner/admin.
- Explicit publisher workspace selection is authorized server-side by `resolveContentWorkspaceForUser()`.
- An explicitly requested unauthorized workspace does not silently fall back to the personal workspace.
- `ownerWorkspaceId` represents the content/public owner while actor fields remain separate for authorization/audit.
- Personal public identity no longer falls back to phone/email for its display name.

## UI and route inventory

This is the Phase 0 inventory used as the starting map for later remediation. It is intentionally focused on the surfaces named by the remediation plan and their direct data boundaries.

### Dashboard and owner routes

| Surface | Primary route/file | Data/API boundary | Phase relevance |
| --- | --- | --- | --- |
| Dashboard overview and legacy views | `/me` — `app/(dashboard)/me/page.tsx`, `MeDashboardClient.tsx` | multiple `/api/me/*` routes | dashboard shell, overview, collections |
| Product analytics | `/me/products/[slug]/analytics` | product analytics services/routes | analytics navigation |
| Product growth | `/me/products/[slug]/growth` | growth/revenue routes | Plus growth tools |
| Revenue center | `/me/revenue` | `/api/me/revenue/*` | Plus, subscription, promotions |
| Revenue product insight | `/me/revenue/insights/[slug]` | `/api/me/revenue/insights/[slug]` | product analytics |
| Public identity | `/me/workspaces?view=identity` | `/api/me/workspaces*` | identity source/editing |
| Members/access | `/me/workspaces?view=members` | workspace member/invite routes | optional collaboration |
| Personal public profile | `/me/public-profile` | public-profile APIs | personal identity |
| Campaign management | `/me/hamrahi/[slug]` | campaign owner APIs | campaign ownership |
| Supported campaign detail | `/me/campaign-tracking/[slug]` | campaign/payment APIs | supporter experience |

### Public content routes

| Surface | Route | Main implementation/data |
| --- | --- | --- |
| Product list | `/products` | `app/products/ProductListClient.tsx`, `GET /api/products` |
| Product detail | `/products/[slug]` | `lib/data/products.ts` |
| Need list | `/needs` | `GET /api/needs` |
| Need detail | `/needs/[slug]` | `lib/data/needs.ts` |
| Need submit | dashboard `/me?view=need-submit` and `/needs/submit` entry | `components/needs/NeedSubmitForm.tsx`, `POST /api/needs` |
| Hamrahi list | `/hamrahi` | `lib/data/campaigns.ts` |
| Hamrahi detail | `/hamrahi/[slug]` | `lib/data/campaigns.ts` |
| Public maker | `/makers/[slug]` | maker public-profile resolver |
| Public person | `/people/[username]` | personal public-profile resolver |
| Search | `/search` | `lib/data/public-search.ts`, `/api/search/*` |

### Shared identity and interaction boundaries

| Concern | Files |
| --- | --- |
| Public publisher projection | `lib/public-profiles/publisher-identity.ts` |
| Plus badge resolver/policy | `lib/public-profiles/plus-badge.ts`, `plus-badge-policy.ts` |
| Shared identity UI | `components/identity/IdentityAvatar.tsx`, `PlusBadge.tsx`, `PublisherIdentitySelector.tsx` |
| Workspace switcher | `components/workspaces/WorkspaceSwitcher.tsx` |
| Interaction client state | `lib/hooks/useEntityInteraction.ts` |
| Interaction server state | `app/api/interactions/route.ts` |

## F01–F03 status table

| Finding | Current status at audit HEAD | Safe reproduction / evidence | Required follow-up |
| --- | --- | --- | --- |
| **F01 — early need submission** | **OPEN — partially remediated** | Navigation buttons in `NeedSubmitForm.tsx` are now explicit `type="button"` and only the final action is `type="submit"`, so the original implicit-button cause is no longer present. However `handleSubmit` has no operation idempotency contract, no request key, and no server-backed retry identity. The client only disables the final button after state changes. The successful response also discards the returned `slug` and shows no direct link to the created need. Therefore the full acceptance condition (double-click/retry => one record and success link to that record) is not satisfied. | Add a scoped idempotency contract for final create, cover double-click/retry/payload mismatch, retain returned slug, and add focused acceptance coverage. |
| **F02 — support count double counting** | **OPEN — directly reproducible from current code** | `ProductListClient.tsx` computes `product.supportCount + (interaction.counts.support || (isSupported ? 1 : 0))`. `useEntityInteraction.ts` receives `counts.support` from `/api/interactions` as the authoritative total. Once hydrated, a server total of 3 plus product total 3 renders 6. The use of `||` also treats authoritative zero as fallback. This is the exact failure described by F02. | Use one total source: initial product count before interaction counts are ready, authoritative hook total after readiness; preserve zero and add race/failure tests. |
| **F03 — physical product filter** | **OPEN — hotfix partially present** | Current product list mapper includes `physical`/ `hardware` => «محصول فیزیکی»; `GET /api/products` accepts `kind=physical`; and `lib/data/products.ts` filters physical as `["physical","hardware"]`. This repairs part of the original mismatch. The mapper still defaults every unknown kind to «وب‌سایت», the mapping is duplicated across client/server rather than canonical/shared, and no end-to-end fixture was found proving list + search + count + combined filter + pagination share the same physical semantics. Full F03 acceptance is therefore not demonstrated. | Introduce/consume one canonical kind mapping, preserve unknown as unknown, add controlled physical/legacy fixtures and acceptance coverage across list/search/count/pagination. |

## Detailed reproduction notes

### F01

Current final form structure is safer than the original observation:

- Back: `type="button"`
- Next: `type="button"`
- Final send: `type="submit"`
- Form: `onSubmit={handleSubmit}`

This means Phase 0 does **not** claim that clicking Next still produces a POST on the current HEAD.

The finding stays open because the remediation plan's acceptance criterion is stronger than the original UI symptom. A correct final state must also prove:

1. Previous-step navigation and Enter do not create a record.
2. Explicit final submit creates exactly one record.
3. Double-click and retry cannot create duplicates.
4. Reusing an idempotency key with a different valid payload is rejected.
5. The success state points to the exact created need.

Those behaviors are not all established by the current implementation.

### F02

Current code path:

1. `/api/products` returns `product.supportCount`.
2. `useEntityInteraction()` later fetches `/api/interactions`.
3. That route supplies interaction `counts` as totals.
4. The card adds the two values.

Minimal deterministic reproduction without mutating data:

- initial product count = 3
- hydrated interaction count = 3
- rendered formula = 3 + 3 = 6

For authoritative count 0, `counts.support || fallback` can also select a fallback instead of preserving zero.

No production write is required to reproduce this logic defect.

### F03

The current code has three independently maintained representations:

- client display map in `ProductListClient.tsx`
- server query `kindValues` in `lib/data/products.ts`
- public search/category normalization in `lib/data/public-search.ts` / search taxonomy

The list-side physical hotfix is visible, but Phase 0 cannot mark the finding fixed until a single semantic contract and acceptance fixture demonstrate equivalent behavior across the required surfaces.

The current client fallback:

`KIND_TO_TYPE[(p.kind || "").toLowerCase()] ?? "وب‌سایت"`

also violates the remediation requirement that unknown kinds must not be silently interpreted as website.

## Existing evidence that must be preserved

The audit found useful existing coverage that later phases should extend rather than replace:

- `lib/release/product-submission-resilience.test.mjs`
- `lib/release/workspace-route-resilience.test.mjs`
- `lib/release/workspace-schema-degradation.test.mjs`
- `lib/release/workspace-schema-rollout-compat.test.mjs`
- `lib/workspaces/routes.test.ts`
- `lib/public-profiles/plus-badge-policy.test.ts`
- dashboard overview release/integration tests

These tests do not by themselves satisfy the missing F01–F03 acceptance matrix above.

## Phase 0 exit checklist

- [x] Original remediation starting SHA recorded.
- [x] Current audit source HEAD recorded.
- [x] Repository instructions/gates inspected.
- [x] Plus, entitlement, role, and workspace ownership contracts read.
- [x] Owner/dashboard/public UI routes inventoried.
- [x] Relevant API/data boundaries inventoried.
- [x] F01 safely inspected and classified with evidence.
- [x] F02 deterministically reproduced from current code without a production write.
- [x] F03 inspected across client list and server filter paths and classified with remaining gaps.
- [x] No open finding has been mislabeled as fixed.

## Phase 0 result

**Phase 0 — Baseline and inventory: COMPLETE.**

The baseline is now sufficiently explicit to continue remediation without assuming that F01–F03 or later identity/dashboard requirements are complete. Open findings remain intentionally open and must be closed by their implementation/acceptance phases.
