# Maker profile phase 6: public UI

Phase 6 turns the bounded `getPublicMakerProfile()` payload into the final public
maker experience without adding a second data source or weakening the privacy
rules established in phases 1–5.

## Page structure

The `/makers/[slug]` page now follows the same public-detail hierarchy used by
products, needs, and campaigns:

1. Shared entity breadcrumb
2. Maker hero with optional cover, avatar, verified state, headline, location,
   public website, follow state, and owner management action
3. A separate five-item stats strip
4. Accessible tabs for overview, products, campaigns, needs, team, and about
5. Responsive, typed cards and explicit empty states

## Rendering contract

The server page remains the single caller of `getPublicMakerProfile()`. The
interactive client component receives the already-filtered payload and does not
issue another maker-profile API request.

Overview is intentionally bounded: it shows at most three products, three
campaigns, three needs, four team members, and six recent activities. Full
bounded collections are rendered only after the visitor selects their tab.

Registered team destinations stay internal to `/people/[username]`; external
portfolio and website destinations open in a new tab with the reviewed public
link attributes. Runtime-selected media stays inside `RuntimeImage`.

## Data and release impact

- No new database migration is required.
- No phase 1–5 API or payload contract changes.
- The follow control is server-primed with `viewerState` and follower count,
  then refreshes through its existing private endpoint.
- The new phase 6 release test is included automatically by `test:release`.
