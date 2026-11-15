# Resource optimization: list reads and product metadata

Base: `AlirezaRuohi/rawag` master `e563f9403280502fa8741761aee2e6ddd691c449` after merging PR #259. This round targets source changes and GitHub only.

| Finding | Change | Verification |
| --- | --- | --- |
| MEDIUM F10 | Products and Hamrahi share a cancellable request lifecycle. Nonempty searches wait for a 250 ms quiet interval; cleanup cancels queued work and aborts in-flight HTTP reads. A late response, decoding result or rejection cannot update a newer query's state. | Controlled-clock tests cover rapid Persian typing, cleanup before dispatch, transport abort, late success/rejection, current failure and recovery. |
| MEDIUM F06, Hamrahi portion | Reuse a successful SSR list for the matching initial desktop query, including a successful empty list and React Strict Mode effect replay. Request again for different responsive page sizes, filters, pagination or explicit retry. Preserve the existing cards on API failure. | Request scheduling tests verify cancellation before dispatch. TypeScript, lint and build check the actual client/server wiring. Browser hydration and authenticated fixtures are not claimed as verified. |
| SSR failure recovery | Products and Hamrahi now distinguish a successful empty response from a server-read failure. A failed SSR read triggers the client request; successful SSR data can be reused. | Server helpers carry an explicit `loaded` flag into each list client. No inferred success from array length. |
| MEDIUM F07, metadata portion | Product metadata uses one narrow product query, with no workspace/creator joins, discussion/reply reads, ranking calculation, interaction counts or viewer state. The detail page and metadata share the same text/media projection. | Mocked Prisma tests assert one query, exact selected fields, Persian slug decoding, nonpublic status exclusion, private metadata omission, and equivalence to real detail mapping/indexing decisions. |

## Boundaries and remaining findings

- HIGH F02 remains open: cross-request public-list caching still needs coordinated invalidation for publication, removal, visibility and publisher identity. This round adds no shared cache or stale authorization decisions.
- F06 is only partially addressed. The Needs list still refreshes its combined public/owner data and rankings; skipping that refresh would lose existing behavior. Responsive Hamrahi pagination can still require one request because the SSR page size is eight.
- F07 does not introduce a shared product-detail cache. The owner-aware detail loader retains its authorization and legacy workspace-schema fallback; the narrow SEO query uses only existing core product columns.
- F08 ranking deduplication/caching, F09 bounded detail/discussion reads, F11 deeper probe consolidation and F14–F16 remain follow-ups. F04 publication-driven fanout also remains beyond the first-round throttling mitigation.
- Search results and component styles, input semantics and RTL layout retain their existing contracts. No database migration, retention cleanup, dependency upgrade, environment change or platform operation is included.

## Validation

- Seven focused behavior tests passed: four list request lifecycle tests and three public metadata/query-contract tests.
- Project ESLint (`eslint --quiet`), route type generation, application TypeScript and test TypeScript passed.
- Full configured unit/release suite: 1,415 passed, zero failed/cancelled/skipped. New lifecycle tests are included in `test:validation`; new metadata tests are included in `test:seo`.
- Phase 5 quality guard passed (1,155 files, 345 effects); Phase 6 release gate passed (91 migration files inspected, none applied).
- Production-mode Next.js 16.4.2 build succeeded; the function trace guard passed all 416 traces. Local database-backed prerender reads used their existing fallback paths; this is compilation/build verification, not a live database acceptance test.
- `git diff --check` passed. Build-generated icon changes were excluded from the source change.
- Browser-based hydration and signed-in workflows were not run: the local Chromium process could not start under the execution restrictions.
- Database-backed integration requires a PostgreSQL/Redis fixture; no production database was queried or changed.
