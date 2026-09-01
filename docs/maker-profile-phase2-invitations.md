# Maker profile — Phase 2: collaboration invitation and consent

## Security boundary

Public team consent and workspace authorization are separate decisions.

- A collaboration invitation always creates/uses a **pending, hidden** `WorkspaceTeamMember`.
- No recipient becomes public until they accept.
- `accessRole` is optional. If present, it can only be `admin`, `content`, or `finance`; `owner` is never granted by invitation.
- An external recipient cannot accept an invitation that grants internal workspace access until they sign in with the verified invited identity.
- Accepting an invitation never changes the role of an already-active `WorkspaceMember`.

## Existing Ravaj users

An existing verified user receives an in-app invitation tied to `targetUserId`. A magic token is not sufficient for this case: acceptance requires the invited user's authenticated session. This also fixes the legacy behavior where a known user could previously be inserted into `workspace_members` immediately by an owner/admin.

## External collaborators

Unknown recipients receive a 256-bit one-time magic token directly through their email/SMS destination. The raw token:

- is stored only as SHA-256 in the database;
- is never returned to the inviter;
- travels in the URL fragment (`#token=...`), so it is not sent in HTTP request URLs, CDN logs, or Referer headers;
- is removed from the address bar by the invite client immediately after reading it;
- is revalidated against the fresh database row inside the accept/decline transaction.

If an external collaborator later verifies the invited email/phone in a Ravaj account, the already-consented team row is linked to that User. This does **not** publish their `UserPublicProfile`; personal-profile visibility remains opt-in.

## Delivery abuse controls

- invitation lifetime: 7 days;
- resend cooldown: 60 seconds;
- maximum delivery attempts per invitation: 8;
- workspace-wide invitation delivery budget: 50 attempts per rolling 24 hours;
- one pending collaboration invitation per `(workspace, recipient)` enforced by a partial unique database index;
- resend token rotation and delivery-budget claim are atomic;
- external magic tokens are never exposed to the workspace manager.

## CSRF and privacy

All mutation APIs require same-origin browser requests. Manager APIs are private/no-store and require `owner` or `admin`. Recipient APIs return only workspace/team presentation fields and never expose recipient email, phone, token hash, permission role, or account-security data.


## Additional hardening after Phase 1 audit

- Cookie-authenticated mutation APIs use a strict same-origin gate; missing Origin/Fetch-Metadata is rejected rather than trusted.
- Acceptance and decline re-check the intended verified recipient again inside the database transaction to close authorization TOCTOU windows.
- Revocation uses a conditional pending-state claim, so it cannot overwrite a concurrently accepted invite.
- New-invite abuse is bounded per actor and per recipient in addition to the workspace delivery budget and per-invite resend cap.
- Manager-supplied avatar URLs are restricted to trusted Ravaj/Vercel Blob image hosts; arbitrary remote tracking-pixel hosts are not rendered on consent pages.
