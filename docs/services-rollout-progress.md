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
| development | `/services/development` | Code updated; await latest build and browser-quality validation |
| design | `/services/design` | Pending |
| marketing | `/services/marketing` | Pending |
| legal | `/services/legal` | Pending |
| finance | `/services/finance` | Pending |
| consulting | `/services/consulting` | Pending |
| support | `/services/support` | Pending |
| investment | `/services/investment` | Pending |
| knowledge | `/services/knowledge` | Pending |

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
