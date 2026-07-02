# Vercel install fix

The previous deployment failed before `next build`, during dependency installation:

```txt
npm error Exit handler never called!
```

That is an npm CLI/runtime failure on Vercel, not a Next.js build error. This package switches Vercel installation from npm to pnpm.

## Important Vercel dashboard setting

If you manually set an Install Command in Vercel Project Settings, replace it with:

```bash
corepack enable && pnpm install --no-frozen-lockfile --no-color
```

or clear the field so Vercel uses `vercel.json` from this repo.

## Files changed

- `package.json`
  - switched `packageManager` to `pnpm@9.15.9`
  - pinned dependency versions
  - removed npm engine requirement
- `vercel.json`
  - install uses pnpm instead of npm
  - build uses `pnpm run build`
- removed `package-lock.json`
- added `.pnpmrc`

## After pushing to GitHub

Redeploy on Vercel. The log should say:

```txt
Running "install" command: `corepack enable && pnpm install --no-frozen-lockfile --no-color`
```

If it still says `npm install` or `npm ci`, your Vercel dashboard has an Install Command override. Change that setting.
