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
