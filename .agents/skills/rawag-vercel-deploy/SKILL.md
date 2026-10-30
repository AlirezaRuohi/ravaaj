---
name: rawag-vercel-deploy
description: Mandatory deployment workflow for the Rawag repository on Vercel. Use whenever a Rawag change is being deployed, previewed, promoted, or redeployed.
---

# Rawag Vercel Deployment Discipline

This skill is mandatory for every Rawag Vercel deployment. A deployment is the final release operation for a completed change round, not a way to discover unfinished work.

## Core rule

- Finish the entire requested change set before starting a deployment.
- Start one deployment only after code review and the full pre-deployment checks are complete.
- Never start a second deployment while the first is queued, building, or in an unknown state.
- Wait for the deployment to reach a terminal state and inspect that exact deployment.
- If it fails, inspect its build logs, identify the first actionable root cause, fix the cause, rerun the relevant checks, and only then start one retry.
- Do not create repeated deployments for individual files, small commits, or incremental visual checks.
- A failed deployment is not permission to retry blindly. A retry requires a code/configuration correction or a documented transient infrastructure cause.

## 1. Define and complete the change round

1. Confirm the requested target: Preview or Production. Never infer Production from a general request to deploy.
2. Identify the exact repository, branch, and commit that will be deployed.
3. Review the complete diff against the intended base branch. Check for unrelated changes, missing files, generated artifacts, accidental secrets, and incompatible migrations.
4. Finish all requested phases and their tests before deployment. Do not deploy after each phase unless the user explicitly requests a separate release.
5. Confirm the working branch contains every intended change and that the deployment commit is immutable and recorded.

## 2. Pre-deployment checks

Run the repository's applicable release checks before deployment. For the current Rawag project, the default quality gate is:

1. yarn pwa:icons
2. yarn auth:normalize
3. yarn db:generate
4. yarn quality:phase5
5. yarn lint:ci
6. yarn typecheck
7. yarn test:unit
8. yarn quality:phase6
9. next build

Use yarn build or the configured Vercel build command when it runs these gates. Do not claim a check passed unless its result was observed. If local execution is unavailable, state that limitation and use the single Vercel build as the authoritative build check.

Before Production:
- Confirm the exact branch/commit is intended for Production.
- Confirm required environment variables and database migrations are ready.
- Do not run destructive migrations or data repair as an implicit part of deployment.
- Do not promote a Preview deployment unless the user explicitly requested Production and the exact artifact has passed the agreed checks.

## 3. Start exactly one deployment

1. Trigger one deployment for the selected branch and commit.
2. Immediately record its deployment ID, commit SHA, target, and URL.
3. Monitor that deployment ID until it reaches READY, ERROR, CANCELED, or another terminal state.
4. Do not trigger another deployment while it is QUEUED, INITIALIZING, BUILDING, or its state cannot be confirmed.
5. Do not run deployment creation in parallel or issue duplicate deployment commands as a status check.

For Vercel CLI, use the project's configured command and target. Use vercel inspect DEPLOYMENT_ID_OR_URL to inspect the exact deployment and vercel inspect DEPLOYMENT_ID_OR_URL --logs to inspect its build logs.

## 4. Failure recovery

When a deployment fails:

1. Inspect the exact failed deployment's full build logs, not only the summary error.
2. Find the first actionable compiler, lint, dependency, environment, or build-script error. Distinguish the root cause from later cascading errors.
3. Inspect the implicated source/configuration and its surrounding call sites. Do not make speculative edits.
4. Fix the root cause while preserving existing behavior and unrelated changes.
5. Run the narrowest relevant test first, then rerun the complete applicable pre-deployment quality gate.
6. Verify the new commit includes the correction and no unintended changes.
7. Start one new deployment only after the failed deployment is terminal and the correction is complete.
8. Wait for the retry to finish and inspect its result. If it fails again, repeat log-based diagnosis; never retry unchanged code.

Transient Vercel infrastructure failures may be retried only after the logs establish that the failure was not caused by application code or configuration.

## 5. Success verification

After READY:

1. Confirm the deployment belongs to the expected repository, branch, commit SHA, and target.
2. Confirm the expected Production alias or Preview URL points to that deployment.
3. Run the repository's relevant post-deployment smoke checks against the deployed URL when available.
4. Check critical routes and the affected user workflow. Do not claim functional verification based solely on a successful build.
5. Report the deployment ID, commit, target, URL, build result, smoke-check result, and any remaining unverified items.

## 6. Reporting

The final report must clearly distinguish:
- Code changes completed.
- Checks actually executed and their results.
- Deployment state and exact target.
- Runtime or manual checks not performed.
- Any remaining risks.

Never report a deployment as successful before Vercel confirms READY. Never report Production updated when only a Preview deployment was created.

## Guardrails

- One deployment per completed change round; only a log-diagnosed, corrected retry is allowed after failure.
- No deployment while implementation or tests are still in progress.
- No blind retries, concurrent deployments, or deployment loops.
- No Production promotion without explicit Production intent.
- No secrets, tokens, environment values, or private deployment credentials in logs or final reports.
