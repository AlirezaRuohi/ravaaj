# Rawag Plus — Conversion copy revision (2026-10-12)

## Evidence and approach

Reviewed current Rawag Plus preview source and the unchanged plan quota catalog before rewriting. Principles learned from public UX and conversion research:

- Nielsen Norman Group, "User-centric vs. Maker-centric Language": begin with visitors' needs; avoid internal jargon and generic promotional claims: https://www.nngroup.com/articles/user-centric-language/
- Nielsen Norman Group, "Explicitly State the Difference Between Options": explain who each offer is for and distinguish key features: https://www.nngroup.com/articles/explicit-differences/
- Nielsen Norman Group, "Better Link Labels": CTA wording should specifically describe what opens on click: https://www.nngroup.com/articles/better-link-labels/
- CXL, "10 Principles of Effective Pricing Pages": help buyers choose a tier, make comparisons easy, address uncertainty, clarify what happens next: https://cxl.com/blog/10-principles-of-effective-pricing-pages/
- Baymard, "Structuring Product Page Descriptions by Highlights": use short, scannable highlights followed by the complete information: https://baymard.com/research-articles/structure-descriptions-by-highlights

RewriteLy Humanizer was invoked using the **landing** channel with high warmth and directness for the source page's core headline, tier framing and CTA text. The integration returned widget state indicating further client-side processing (`needsProcessing: true`), not completed revised text. Therefore the actual proposed page edits were authored and carefully checked against the existing catalog; **do not claim an externally generated Humanizer final script**.

## Copy changes

- Hero now starts with the visitor's two main questions: looking for a suitable product, or wanting their own product to be noticed. CTA labels describe **comparison** and **18-service exploration**, rather than offering a purchase that cannot be completed.
- Each tier has a distinctive short user-centered value proposition: Discover for understanding choices, Growth for product feedback/operations, Peak for combined personal and team access at higher limits.
- All numeric quotas, terms (1/3/6/12 months), account/workspace scope and catalog names remain unchanged.
- All 18 add-on cards have distinct benefit-led descriptions and a natural explanation in their details; their detailed modal audience paragraph also speaks to the visitor directly. Three benefits, usage instructions, formal exclusions and constraints stay intact.
- Checkout still disabled; no fake discounts, countdowns, testimonials, financial values, guaranteed reach/sales, urgency or exclusivity. No images, pricing schema or payment flags changed.
- No production deployment; review via independent Draft PR and run test suite and browser testing when Vercel deployment quota becomes available.

## Post-launch test plan

Track click-through for plan comparison, tier card details and each add-on modal, reading depth, exit rate, mobile taps and price availability; run a randomized A/B copy test only **after** consent/privacy instrumentation and real operational readiness. Source research suggests directions to test, not a guaranteed uplift rate.
