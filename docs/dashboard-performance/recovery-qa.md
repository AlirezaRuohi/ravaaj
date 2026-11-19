# Dashboard recovery acceptance

The comparison runs two production builds in the same Chromium, with the same Next.js 16.4.6, viewport, PostgreSQL fixture database, Redis, and dashboard user. The baseline contains the Railway source at d252431 plus the same framework patch and the existing product metadata type fix needed for compilation.

## Reproduce locally

- Use a loopback PostgreSQL database named `ravaaj_dashboard_qa` and a separate local Redis. Apply the repository migrations. The creator-slug migration expects a designated existing workspace, and the Data API lockdown migration expects the Supabase roles. Prepare the test prerequisites in the isolated database when starting from an empty cluster.
- Set `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, and an isolated fixture password in `DASHBOARD_QA_PASSWORD`. Run `node scripts/performance/dashboard-seed.mjs` to create the two fixture users and their workspace products.
- Build the baseline and candidate with `yarn build:railway` and start them separately on loopback. Start Chromium with a loopback CDP listener. For each version, set `DASHBOARD_QA_URL`, `DASHBOARD_QA_CDP`, `DASHBOARD_QA_VARIANT` and `DASHBOARD_QA_OUTPUT`, then run `node scripts/performance/dashboard-browser.mjs`. Use `baseline` and `candidate` as variant names.
- To repeat the overview database measurement, run `NODE_ENV=test node --import tsx scripts/performance/overview-db.mjs /path/to/worktree /path/to/result.json` separately for each worktree against the same database. The script excludes the first call and records Prisma query events and end-to-end wall time for the next 20 reads.

The browser counts actual network requests and times a DOM click through the next frame where the fixture product or the completed empty discussion state is visible. React's DevTools hook counts root commits during the observation window. Preserve the same viewport and fixture contents on both versions. HAR captures can include authentication headers or cookies. Keep the raw captures local and redact them before sharing.
