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

## Release safety
- Implement separate, auditable phases on dedicated branches; use preview and tests before considering a production merge.
- Do not enable subscription sales, gifted access, database migrations or paid claims just because a UI exists.
- Preserve legacy `free`/`pro` customers and existing subscriptions during the transition. Never reset or seed production destructively.
- Do not claim a completed test or deployment unless its actual result was checked.
