---
name: rawag-ui-ux
description: Enforce Rawag's existing visual system for every UI/UX change, especially custom form scrollbars, dropdowns, mobile responsiveness and interactions.
---

# Rawag UI/UX Design System

## Mandatory workflow
1. Before modifying UI, inspect the closest existing production component implementing the same pattern. Locate shared components, CSS variables, Tailwind tokens and form styles. Do not guess colors, widths, radii or animation values.
2. Reuse the existing shared component and styles. If several implementations differ, choose the established reusable implementation and do not introduce another one-off variant.
3. Scope changes to the requested feature; avoid unintended restyling and regression in other pages.
4. Verify at mobile, tablet and desktop widths, with RTL Persian layout, keyboard input and touch interactions.

## Scrollbars (required)
- All scrollable form containers, dropdown option lists, dialogs, popovers and similar surfaces must inherit the existing Rawag custom scrollbar visual treatment: matching thumb/track colors, width, rounded corners and hover behavior.
- Reuse existing project utility classes or tokens. Support applicable Chromium/WebKit and Firefox scrollbar APIs; preserve functionality and accessibility.
- Do not replace the site's colored custom form scrollbar with default browser scrollbars or introduce unapproved scrollbar styling.
- A deliberately hidden scrollbar may be used only where the existing pattern explicitly hides it and scrolling remains usable.

## Dropdowns/selects (required)
- All dropdowns, selects, comboboxes and popover option lists must match existing Rawag dropdowns: trigger, icon, border, radius, shadow, spacing, menu background, options, selected/hover/focus/disabled states, transition and opening direction.
- Do not expose unstyled native select UI on surfaces intended to use the Rawag custom selector. Preserve native semantics or accessible equivalent.
- Long option lists must scroll using Rawag's custom scrollbar and an appropriate maximum height.
- Prevent viewport overflow, stacking/z-index issues and clipping by modal parents. Match RTL alignment.
- Support keyboard navigation, Escape, focus management, ARIA labeling/roles when appropriate, and touch target sizes.

## Interactions and responsive UI
- Interactive controls require pointer cursor where appropriate and consistent hover, active and focus-visible states.
- Use subtle consistent animation; respect prefers-reduced-motion.
- Test 320–390 px mobile viewports, tablet and desktop; dropdowns must not overflow the screen or obstruct form navigation.
- Avoid layout shift, scroll trapping and nested scrolling bugs.

## Current known regression
- On company signup/registration, the opened company-related dropdown currently looks unlike other Rawag dropdowns. Replace its visual treatment by reusing the shared Rawag selector and matching the custom colored scrollbar, without changing signup data flow, validation or options.

## Acceptance checklist
- Custom scrollbar matches existing forms visually.
- Dropdown matches the shared Rawag component visually and behaviorally.
- Works with long lists, keyboard, touch and RTL.
- No mobile overflow, clipping or broken z-index.
- No unrelated changes, no regression to registration.
- Run relevant lint/build/tests where possible; report unverified checks honestly.
- Follow Rawag deployment discipline: at most one production deployment per change round; do not deploy merely to add this skill.

## Guardrail
This file defines implementation rules and does not itself fix existing UI defects. Inspect live repository styles before changing code.
