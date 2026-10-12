# Rawag project working rules

## UI/UX: required source for every UI change
- Before changing or creating Rawag UI, consult https://github.com/nextlevelbuilder/ui-ux-pro-max-skill and its `.claude/skills/ui-ux-pro-max/SKILL.md`, `references/quick-reference.md`, applicable searchable data, and Next.js stack guidance.
- This skill is an external design reference, not permission to change unrelated pages or replace Rawag's established visual identity.
- Preserve Rawag's existing Vazirmatn font, violet-led palette, Lucide icons, layout primitives, header, footer, spacing and components wherever possible. Prefer existing shared components before introducing new ones.
- All Persian UI must use `dir="rtl"`, right-aligned content, natural Persian copy, suitable number formatting and deliberate LTR isolation for URLs, identifiers, code or mixed-direction strings.
- Design mobile-first. Interactive controls must be keyboard accessible, focus-visible, correctly labeled, have working actions and pointer cursor, and be tappable without hover. Never use hover as the only way to access a feature.
- Respect `prefers-reduced-motion`; animations must be subtle, purposeful, and avoid layout shifts. Avoid emoji as icons, horizontal overflow, clipped text, tiny buttons, icon misalignment and low-contrast states.
- Check both mobile (375px, 390px) and desktop widths, accessibility, RTL order, loading/error/disabled states, and functional links. The existing main navigation must remain intact unless the user explicitly requests a change.
- Review `docs/rawag-plus-v2-roadmap.md` when building Rawag Plus plan pages; no purchase CTAs may be enabled before entitlements, quotas, fulfilment and end-to-end payment readiness are verified.

## Rawag Plus V2 pricing: mandatory admin capabilities
- Treat plan and add-on pricing as two parts of one admin-only pricing center. An authorized admin must manage prices for all V2 plans (discover, growth, peak, each supported duration) and all 18 ancillary services entirely from the admin panel, without source edits or redeploys.
- Use approved, versioned, database-driven IRT/toman prices with explicit enable/disable and effective-date controls, audited administrator changes, protected dedicated pricing RBAC, input validation, CSRF/origin and rate limits.
- The browser may display a price but must never set the amount to be charged. Obtain the active approved server price immediately before checkout and verify the quoted amount/version against the provider-verified payment.
- Preserve the paid price snapshot and existing subscription/entitlement through later price changes; ensure refunds and renewals reflect their actual historical order and disclosed terms.
- Admin price editing is a release acceptance requirement for Phase 1 (plans), Phase 5 (18 add-ons), and Phase 6 (E2E/RBAC/QA). The Phase 5 add-on editor exists as a draft; it does not imply plan pricing controls or successful live checkout.
- No checkout activation, mocked values or Production flag change merely because the price editor is available. Refer to `docs/rawag-plus-v2-roadmap.md` for full acceptance criteria.

## Release safety
- Implement separate, auditable phases on dedicated branches; use preview and tests before considering a production merge.
- Do not enable subscription sales, gifted access, database migrations or paid claims just because a UI exists.
- Preserve legacy `free`/`pro` customers and existing subscriptions during the transition. Never reset or seed production destructively.
- Do not claim a completed test or deployment unless its actual result was checked.
