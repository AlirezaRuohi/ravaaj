# Rawag Remediation Baseline

Date: 2026-10-02

## Reference

- Repository: AlirezaRuohi/rawag
- Original remediation starting commit: ae6a6b82f30d584bc551db5472ed2093c550daa9
- Phase 0 audit source HEAD: a109dd97c5ac216d8f462001e6e87e43a023b137
- Remediation plan source: Rawag Complete Remediation Plan v2
- Phase 0 evidence: docs/rawag-remediation-phase0-audit.md

## Execution rule

Remediation work is executed incrementally:

1. One focused change set per commit.
2. Deploy after each commit.
3. Verify build/deployment result before continuing.
4. Failed builds are fixed before the next phase begins.
5. A green build does not by itself close a phase; the phase-specific acceptance contract must be evidenced.
6. Open findings must stay labeled open until their acceptance criteria are actually demonstrated.

## Phase tracking

- Phase 0: Baseline and inventory — **complete**.
- Phase 1: Public identity and Plus badge system — pending completion pass.
- Phase 2: Dashboard shell — pending completion pass.
- Phase 3: Identity management — pending completion pass.
- Phase 4: Dashboard overview — complete on the audited branch state.
- Phase 5: Revenue center — pending.
- Phase 6: Growth integration — pending.
- Phase 7: Mobile UX — pending.
- Phase 8: Hardening and regression — pending.

## Phase 0 finding handoff

Phase 0 records the current status of the first critical audit findings without pretending they are fixed:

- F01 early need submission: **open, partially remediated**. Navigation buttons are explicit, but the final create flow does not yet prove the required idempotent double-click/retry contract and success deep link.
- F02 support double counting: **open and reproducible**. Product list detail cards still add the product support total to the interaction total.
- F03 physical filter: **open, partially remediated**. Physical/hardware handling exists in the product-list path, but the mapping is duplicated, unknown still falls back to website in the client mapper, and the required end-to-end fixture evidence is missing.

See `docs/rawag-remediation-phase0-audit.md` for the route/UI inventory, contract review, reproduction evidence, and exact follow-up requirements.
