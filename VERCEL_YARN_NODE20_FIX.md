# Vercel install fix

This version avoids the npm/pnpm registry fetch crash seen on Vercel by:

- pinning Node.js to 20.x instead of 22.x
- switching the Vercel install command to Yarn Classic 1.22.22
- removing pnpm config/lock assumptions
- keeping `prisma generate && next build` in the build script

Expected Vercel install command:

```bash
corepack enable && corepack prepare yarn@1.22.22 --activate && yarn install --no-lockfile --non-interactive --network-timeout 600000 --ignore-engines
```

Expected build command:

```bash
yarn build
```

If Vercel still shows npm or pnpm in logs, clear Project Settings → Build and Deployment → Install Command, or set it manually to the Yarn command above.
