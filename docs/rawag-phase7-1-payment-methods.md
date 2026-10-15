# Rawag Plus — Phase 7.1: admin-managed payment methods

Date: 2026-10-15. This feature branch does not migrate or change Production; all real-payment release switches stay OFF.

## Implemented

- Admin screen `/admin/payment-gateways` now includes **Phase 7.1 Payment Controls**, where an authorized settings administrator can configure or disable a demo method, configure a 16-digit bank card number plus bank/cardholder, and change a demo-only secret of at least 12 characters. Settings are versioned in the existing `admin_records` persistence model and audited via the existing hash-chained `admin_audit_logs`.
- Only the salted scrypt digest of a demo code is retained. The raw code is not returned in admin GET, logs or user responses. Its separate customer flow never creates real financial entitlements. Existing unconstrained simulated payment responses via the legacy `/api/payments` route are retired.
- Payment provider registry reserves `zarinpal` and `behpardakht` with `implemented:false`; provider registry rejects attempted activation. No credentials or external providers are invented or connected.
- Customer `/me/revenue/plus-v2/payment` offers plan/term selection (1/3/6/12 months), a password-protected demonstration (no charge, no entitlement), or an enabled manual bank-transfer request. The amount is read server-side from the approved, versioned `plus_v2_prices` table, not a client amount.
- Manual bank transfer creates a `payments` record with `manual_card_to_card`, a captured price/version/scope snapshot and fixed 15-minute expiry. It exposes the bank card only to the authenticated customer and stores per-order bank details for the pending deadline; the next card setting change cannot alter an already issued invoice.
- Receipt upload must occur within the same 15 minutes. Only PNG/JPEG/WebP verified by signature and under 2,000,000 bytes are accepted. Files are stored as **private Vercel Blob**, accessible only through the staff RBAC route. No public blob URL is returned.
- Finance administrator screen `/admin/manual-payments` lists requests. A receipt alone **never** confirms payment: the administrator must independently verify actual bank funds and enter a unique bank transaction reference and an 8+ character review reason. Approval is serialized and transactionally creates one period-entitlement after running overlap, role and snapshot checks. Rejection creates no entitlement. Existing linked historical subscriptions are preserved.
- Owner-side and admin-side API mutations check session, CSRF/origin, rate limits, content-size bounds, statuses and ownership. Regression tests cover the 15-minute boundary, hash verification, disabled defaults, manual audit/provenance and no-money demo.

## Controls and release conditions

- No Production migration is required for this feature because it uses existing typed `payments` and `admin_records` with JSON metadata. Avoid separate shadow ledger migrations.
- `RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED` defaults OFF. Enabling the method inside Admin does not override this independent Production release gate. The public card transfer UI remains unavailable until the operator explicitly approves this environment flag after an accepted release; no live funds are collected just by saving settings.
- No approved prices exist on the isolated Neon Preview clone (12 plan-term prices absent); the user sees `PRICE_NOT_APPROVED` until the administrator deliberately approves DB catalog entries.
- Private Vercel Blob store must be configured before receipts can be accepted. No test image or banking transaction will be uploaded at an expense without the owner's approval.
- Direct Zarinpal/Behpardakht adapters are not implemented. Their status must remain disabled until merchant integration, signed provider callback and paid/refund verification are separately authorized.
- The owner waived charge-bearing real payment tests. This is **not** a claim of completed financial E2E or bank receipt verification.
- Demo requests are marked `mock:true` and `status:created`; they cannot be interpreted as verified payments and cannot receive paid access.
- Plan currency is IRT. No amount is fabricated and no existing legacy Pro period is replaced.
- For a future real pilot: verify connection to a scoped Staging database, upload/private retrieval, admin RBAC denied/allowed, automatic expiry after 15 minutes, duplicate bank references, changed catalog while pending, two concurrent reviewers, rollback and refund ledger before enabling `RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED`.

## Release evidence

Review GitHub PR Phase 7.1 and its exact commit Vercel Preview status. Keep parent Phase 7 marked incomplete until any unimplemented provider/operational requirements are separately accepted. Production and paid provider remain off.
