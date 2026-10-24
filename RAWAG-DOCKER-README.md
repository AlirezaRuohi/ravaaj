# Rawag local Docker (master-compatible, isolated local Docker)

This package builds the same Rawag application source into a Docker image, with isolated PostgreSQL and Redis. No connection to the production database is made.

## Windows / Docker Desktop

Place all accompanying Docker files at the root of the Rawag Git checkout. Run in **PowerShell**:

```powershell
.\start-rawag-docker.ps1
```

If PowerShell blocks running local scripts, use:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-rawag-docker.ps1
```

The script generates a local `.env.rawag.docker` (only on the first run), builds the image and starts the containers. It **does not seed or erase user data**. Open **http://localhost:3005** after the app becomes healthy.

The image tag is **`rawag-local:master-local`** (default development mode). This is built locally; the downloadable Docker configuration files are **not** a prebuilt OCI image archive.

## Linux / macOS

```bash
cp .env.rawag.docker.example .env.rawag.docker
for key in RAWAG_LOCAL_DB_PASSWORD RAWAG_LOCAL_REDIS_PASSWORD RAWAG_LOCAL_SESSION_SECRET RAWAG_LOCAL_CRON_SECRET RAWAG_LOCAL_HEALTHCHECK_SECRET; do
  value=$(openssl rand -hex 32)
  sed -i.bak "s/^${key}=.*/${key}=${value}/" .env.rawag.docker
done
rm -f .env.rawag.docker.bak
docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml up -d --build
```

## Check status and logs

```bash
docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml ps
docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml logs -f app
```

Health route: http://localhost:3005/api/health .

## Docker image: save and transfer

```bash
docker images rawag-local
docker save -o rawag-master-local.tar rawag-local:master-local
```

To import this `.tar` elsewhere:

```bash
docker load -i rawag-master-local.tar
```

## Optional production-style Docker build

Edit `.env.rawag.docker`:

```env
RAWAG_DOCKER_TARGET=production
RAWAG_NODE_ENV=production
RAWAG_LOCAL_DEV_OTP=false
```

Then run the same Compose command with `--build`. This runs full release checks and Next.js compilation, and may require significant RAM. Running in `production` mode does **not** grant local access to production secrets, users or media. Real outbound SMS, email and production media upload require explicitly configured external providers. For normal development, keep the default `development` mode.

## Do not run local `yarn dev` on port 3005 at the same time

If a local `yarn dev` is running on `3005`, the browser can resolve `localhost` to it instead of the container. You then see the local `.env` database (the old seeded data) and constant Fast Refresh reloads, because two different servers answer the same origin. Stop the local dev server before starting the stack, or run it on another port.

## Safety and persistence

- The app is confined to localhost port `3005`; PostgreSQL and Redis use localhost-only ports `55434` and `6381`.
- The `migrate` job applies Prisma migrations to a **new isolated local database**. It does not seed sample data.
- Never copy production `DATABASE_URL`, `DIRECT_URL` or `REDIS_URL` into this setup.
- Never run `yarn db:seed` on a database with data you want to keep; the project's seed can be destructive.
- `AUTH_EXPOSE_DEV_OTP=true` is **only** for localhost development. Turn it off for non-development use.
- Existing users/products from the live website will not appear in a fresh local database. A separate approved backup/restore is required if test fixtures are desired.
- Keep `.env.rawag.docker` private and out of Git.
- Allocate about 6–8 GB RAM to Docker Desktop when building the full application.

Stop without deleting persisted data:

```bash
docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml down
```

To **permanently delete** the local Postgres, Redis and upload volumes:

```bash
docker compose --env-file .env.rawag.docker -f compose.rawag.local.yml down -v
```
