# Rawag Plus — service dialog usability and image caching review

Date: 2026-10-12. Branch based on PR #104. This update changes only the public plans preview, its 18 service descriptions and regression tests.

## Customer-facing fixes

- Every one of the 18 services now begins with a concrete **what you receive** explanation and three plain-language deliverables, followed by **how to receive/use it** and **before you buy**. Text is grounded in the existing catalog and service rules, and does not promise completed paid fulfillment.
- Each service card opens the details sheet via the labeled action **خرید و توضیحات**. It never starts a charge. The sheet transparently says sale/order is unavailable because there is no payment gateway.
- Removed duplicate generic audience copy from the visible sheet. Service title, short description and duration/quantity unit remain.
- Card and sheet use the *same* Next.js optimized image source, requested width/height (256×256) and `sizes="160px"`. Matching URL and responsive source selection allows the browser to reuse HTTP/memory cache when the selected card's image is already loaded, avoiding an additional differently-sized optimization request. It does not disable browser cache validation or guarantee zero network traffic under every CDN configuration; verify with a real network waterfall.
- The native dialog outer element clips overflow; only its internal content scrolls with a narrow rounded violet-themed scrollbar and sticky close header. On mobile, the sheet remains within the viewport and overscroll is contained.
- Add short press/hover/focus animations for interactive buttons, selected filter/period feedback, and opening/closing the sheet. Exit animation uses Web Animations API; reduced-motion preferences bypass it.
- Previously written browser tests updated for 320–1440px and new button/section labels. Assertions check shared image src and styled content scroll. Browser Playwright still needs an actual run; a successful Vercel compilation alone is not a visual QA pass.

## Release boundary

No production deployment, no image creation/replacement and no changes to the three plan quota tiers, historical orders or checkout activation. Production V2 sales remain blocked while no gateway exists.
