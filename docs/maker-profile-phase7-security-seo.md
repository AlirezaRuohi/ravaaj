# Maker profile phase 7: Security, privacy and SEO

Phase 7 hardens the public Maker, Team and People surfaces without changing the
database. No database migration is required.

## Link and navigation security

- Stored external team destinations are normalized again when public data is read.
- Only public `http:` and `https:` URLs survive; credentials, local/private hosts,
  `javascript:`, `data:` and `file:` destinations fail closed.
- User-owned external links open in a new tab with `noopener noreferrer`,
  `nofollow ugc`, and a `no-referrer` policy.

## Privacy boundary

The Maker service remains a whitelist-only Prisma projection and returns the
typed `PublicMakerProfileData` DTO. It never selects or serializes private email,
phone, permission role, identity, risk, banking, login or settlement fields.
The release suite includes a Public API deny-list regression guard so those names
cannot be added to the public DTO accidentally.

The JSON endpoint is private/no-store, marked `noindex`, and sends
`X-Content-Type-Options: nosniff`.

## Search and structured data

- The canonical URL is derived from the stored Maker slug.
- Only profiles whose visibility is `public` are indexable. `unlisted` and
  `private` profiles are `noindex, nofollow`; missing profiles are also noindex.
- OpenGraph and Twitter metadata use only sanitized public media URLs.
- JSON-LD uses `ProfilePage`, `Organization` or `Person`, `BreadcrumbList`,
  `sameAs`, `knowsAbout`, and truthful `worksFor` relationships for organization
  members. Personal Maker collaborators use `colleague` instead.
- JSON-LD is emitted through the shared injection-safe serializer.
