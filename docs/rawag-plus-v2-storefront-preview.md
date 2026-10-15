# Rawag Plus V2 storefront — UI preview phase

This design updates the existing `/rawag-plus-preview` route only. The shared header/footer are reused unchanged and there is no production merge.

- Reference: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill — accessibility, touch targets, mobile-first, no decorative emoji, visible focus, motion reduction, RTL.
- Hero: independent minimal white panel, with existing brand illustration fallback using the confirmed branded WebP.
- Plans: discover, growth and peak; all listed included benefits; 1 / 3 / 6 / 12 month selection, without fabricated prices or purchase links.
- Add-ons: 18 independently catalogued features; compact category tabs, expandable search, filter and per-product disclosure.
- Checkout/payment is intentionally not wired; all paid actions are visibly unavailable.
- Required binary images from the approved ZIP are named in `lib/revenue/plus-v2-addons.ts` and in `public/images/rawag-plus/ASSET_MAP.md`.
- IMPORTANT: `PLUS_STORE_ASSETS_READY` is false until all WebP assets are uploaded at the exact listed paths, audited for RGBA alpha/size, and preview-tested. This ensures no broken production imagery or incorrect claims that images were committed.
- The source ZIP from the conversation is `rawag_plus_page_assets_webp.zip`. To install locally: `node scripts/install-rawag-plus-assets.mjs /path/to/rawag_plus_page_assets_webp.zip`. This extracts and compresses images in the correct folder. Commit the resulting `public/images/rawag-plus` binary assets to the preview branch, and set the switch to true after review.
