# Rawag Phase 8 — UI/UX and mobile remediation

Date: 2026-10-15
Scope: 11-phase Rawag program, after Phase 7.1 source implementation. This is **not** the unrelated historical "Phase 8" in other release-test filenames.

## System-wide baseline and exclusions
- The repo contains 172 Next.js page routes, including 95 admin page routes (Git tree audit, exact parent SHA `600e0023ba3866376b18336dedaed51c05fee8fd`).
- Do not claim each of these pages was manually browser-tested. Existing responsive tests, common admin/dashboard shell styles and new target-specific audits provide coverage, not proof of exhaustive page QA.
- No Finance gateway switch or Production release flag is changed, `/pricing` remains `noindex`, and no physical product offering is reintroduced.

## Implemented in this pass
1. One shared `RawagSelect` with a portal-based, viewport-clamped, RTL listbox. Keyboard navigation (Up/Down/Home/End/Enter/Space/Escape), focus return, outside click, disabled options, 44px+ touch targets, reduced-motion styles, and the existing Rawag violet scrollbar. No native browser dropdown for its migrated uses.
2. Replaced the native feedback target picker and all three native provider/mode/allowlist pickers in the admin payment-gateway editor. Business values and server submissions remain unchanged, including the demo-only forced sandbox mode and the disabled live choice.
3. Updated identity publisher and geographic selector popovers for the custom scroll thumb, escape-close, focus return, keyboard navigation, and mobile height bounds. Did not change owner/workspace authorization, available identities or data.
4. Unified the company/login scrolling container scrollbar with the Rawag form scrollbar; applied violet thumb overrides in admin form overlays without changing sidebar/table scrollbars.
5. Hardened mobile checkout and receipt review against overflow, long bank identifiers, small file inputs, fixed bottom navigation safe-area and missing pointer/focus states. No financial business logic changed.
6. Reused the already private gated `/e2e-fixtures/dashboard-mobile` route for the new selector test, without exposing E2E fixtures publicly. New regression contracts run in existing `test:release`, and new Playwright matrix covers 320, 375, 390, 768 and 1440px, keyboard, scroll bound and reduced motion.

## Release verification requirements
- Vercel Preview build must be READY for exact commit, with ESLint, typecheck, release regression suite and optimized Next.js build all passing.
- The `tests/mobile/rawag-phase8-uiux.spec.ts` Playwright tests have **only been authored**, not executed by the Vercel build, and must not be described as green without actually running Playwright.
- For full phase 8 closure, audit all routes on real phone/tablet/desktop browser engines, run mobile fixture and authenticated user/admin flows on isolated staging, inspect popup overlays inside modals, verify WCAG keyboard/focus semantics and reduced-motion, and resolve any remaining native form controls.
- Product registration stepper, two-column mobile dashboard summary, responsive cards and fixed-header protections already have separate structural tests; no changes were made to their verified behavior.
- Phase 7.1 payment and manual receipt remain disabled for public collection until independently approved, irrespective of UI release.

Status: **targeted shared UI regressions implemented; complete multi-page interactive browser audit still outstanding.**
