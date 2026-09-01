# Maker / Team public-profile foundation

## Boundary rule

`WorkspaceMember` is authorization data. It answers **what a user may do** inside a workspace and keeps the roles `owner`, `admin`, `content`, and `finance` private.

`WorkspaceTeamMember` is presentation/consent data. It answers **who the public may see** as part of a maker's team. It has no foreign key to `WorkspaceMember`; permission membership is deliberately derived separately from `(workspaceId, userId)` when needed. A public title such as «هم‌بنیان‌گذار» or «طراح محصول» is never inferred from an authorization role.

## Public human profiles

`UserPublicProfile` is opt-in and defaults to `private`. Public pages must source public bio/location/portfolio/social data from this model rather than exposing `User.phone`, `User.email`, `User.address`, `User.lastLoginAt`, `User.riskLevel`, or other account fields.

A future `/people/[username]` route must require both a username and a visible public profile.

## Public maker profiles

`WorkspacePublicProfile` extends the existing Workspace identity with headline, cover image, public location, specialties and social links. It defaults to `private`; publishing these extended fields requires an explicit visibility choice. Existing `Workspace.displayName`, `avatar`, `bio` and `websiteUrl` remain the compatibility source of truth and are not duplicated.

## Team destination rule

1. Registered collaborator with a username **and a visible public person profile** → `/people/[username]`
2. Otherwise, a valid portfolio → portfolio URL
3. Otherwise a valid personal website → website URL
4. Otherwise no link is rendered

External URLs accept only public HTTP(S) destinations, reject localhost/private-network destinations and credentials, and are never fetched server-side merely to create a preview.

## Consent and integrity rules

Creating a `WorkspaceTeamMember` does not make it public. New rows default to `pending` and `publicVisible=false`. Database constraints enforce that:

- a registered team member has a linked `userId`;
- an external team member has no linked `userId`;
- an active member has `consentAt`;
- a visible member is both active and consented;
- public ordering stays inside a bounded range.

Existing `WorkspaceMember` rows are intentionally **not** backfilled into public team records. Phase 2 is responsible for consent-based invitation and activation.
