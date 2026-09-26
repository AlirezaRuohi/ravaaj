# Product analytics contract (v1)

This module implements the product-only analytics contract from the implementation guide.

- Storage timestamps are UTC; report boundaries are converted from an IANA timezone by the reporting layer.
- A valid product view is emitted by the browser only after the document is visible and is idempotent by `eventId`.
- Anonymous identity is a first-party random UUID. IP and User-Agent are never used as visitor identity.
- Session timeout is 30 minutes of inactivity.
- Acquisition (external entry) and discovery placement (inside Rawag) are separate dimensions.
- Missing referrer without UTM is `direct_or_unknown`, never fabricated as organic.
- Product interaction history is append-only and separate from the active `EntityInteraction` state.
- Existing needs, campaign, creator, and generic analytics behavior stays unchanged.
- This migration is additive. Old product counters remain legacy compatibility fields until the reporting cutover is verified.
