# Optimization sync into the Railway deployment branch

Target: `deploy/railway-20261115` at `07540544a98fbdace8ff1e458631f662c359feba`.
Source: `master` at `e4cf221bbc8ba0c44b36a467e69a451181bce175`.
Common ancestor: `b10a14df27375dd8382742e511877939eb0fe0b8`.

The source contains exactly the three resource optimization commits from PRs #259, #260 and #261 beyond the common ancestor. All three rounds are integrated. A merge commit keeps both source and target ancestry so later syncs can recognize the optimization commits as already included.

## Railway compatibility retained

The target branch has nine commits with net changes in seven files. Only `package.json` overlaps the optimization work. Preserve these target-specific changes:

- `railway.json`: Railpack, `yarn build`, `yarn start`, `/api/health` healthcheck and restart policy.
- `scripts/start-server.mjs`: Railway's dynamic `PORT`, binding to `0.0.0.0`, local port fallback and signal forwarding.
- `scripts/run-unit-tests.mjs`: run test subprocesses with `NODE_ENV=test` even if Railpack builds with `NODE_ENV=production`.
- `.dockerignore`, the non-hidden `rawag.docker.env.example`, and the existing release test's corresponding template path.
- `package.json`: retain the Railway start command and test wrapper. Put the complete optimized master test chain in `test:unit:raw`, including interactions and the new resource/cache/pagination tests. Keep the master validation/metadata test additions and all dependency versions.

Every other source file from the optimization rounds is identical to the source master version. No environment values, live data, migrations or hosting settings are changed by this sync. The user identifies this branch as the existing Railway deployment source; pushing the branch may trigger its existing automatic deployment, but no manual deployment is requested or performed here.

## Verification

Validation results are recorded below after the merged source is checked. GitHub-only delivery does not establish the outcome of a later Railway deployment.

- `NODE_ENV=production yarn build`: passed, using the retained Railway test-mode wrapper. Includes icon preparation, auth normalization, Prisma generation, phase 5, ESLint, application/test TypeScript, all unit suites, phase 6 and the production Next build.
- **1,444 tests passed; 0 failed; 0 skipped.** Interaction, resource/cache/pagination and public metadata tests are included in the wrapped raw test chain.
- All **416 function traces** passed the existing native-Prisma / redundant-WASM guard.
- `node --check` passed for both Railway scripts. Package assertions confirm that every optimized master test suite remains present and dependency versions are unchanged.
- The built server started through `scripts/start-server.mjs` with `NODE_ENV=production` and a dynamically supplied `PORT`. `GET /api/health` returned HTTP 200 with `{ok:true,status:"live"}`. The local process was stopped afterward.
- `git diff --check`: passed. Unrelated prebuild-generated icon changes are excluded from the commit.
- No Railway dashboard/API inspection, manual deployment, live database write or environment-variable change was performed. Browser acceptance, external-service integration and the outcome of Railway's automatic deployment are not established by these local checks.
