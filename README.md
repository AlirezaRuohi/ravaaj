# Ravaaj
### Discover, evaluate, and support Iranian digital products

Ravaaj is a full-stack platform for discovering Iranian digital products and connecting the people behind them. It brings product discovery, maker profiles, community needs, collaboration, launch activity, and platform operations into one product.

**Live product:** https://www.ravaaj.ir  
**فارسی:** [خلاصهٔ فارسی](#معرفی-فارسی)

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16-black?logo=next.js">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript">
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-ioredis-DC382D?logo=redis">
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs">
</p>

## Product overview

The platform is designed around two sides of the digital-product ecosystem:

- **Discovery:** browse, search, filter, and explore products, makers, and public launches.
- **Participation:** publish a product, share a need, find collaborators, follow activity, and take part in community campaigns.

The application also includes a dedicated operational workspace for moderation, user and product management, payments, communications, media, and platform health.

## Selected capabilities

- Server-rendered product discovery with database-backed search, filters, sorting, and pagination.
- Maker profiles, product submissions, launch scheduling, public needs, and collaboration flows.
- User workspace and administrative operations with role-aware access checks.
- OTP sign-in through configurable SMS and email providers.
- Persistent application data with PostgreSQL and Prisma; Redis-backed OTP and session infrastructure.
- Media workflows designed for persistent object storage, including validation and maintenance jobs.
- Operational health/readiness endpoints, incident records, scheduled maintenance, and backup verification workflows.
- SEO-focused product and category pages, metadata, and crawl-quality checks.

## Architecture

~~~mermaid
flowchart LR
    Visitor[Visitors and makers] --> Web[Next.js App Router]
    Admin[Administrators] --> Web
    Web --> Domain[Application and domain services]
    Domain --> DB[(PostgreSQL)]
    Domain --> Cache[(Redis)]
    Domain --> Media[(Vercel Blob)]
    Scheduler[Scheduled maintenance] --> Domain
    CI[GitHub Actions] --> Quality[Quality, integration and browser tests]
    Quality --> Web
~~~

### Technology

| Area | Technologies |
|---|---|
| Application | Next.js 16, React, TypeScript |
| Data | PostgreSQL, Prisma |
| Sessions and short-lived state | Redis, ioredis |
| Media | Vercel Blob, Sharp |
| Validation | Zod |
| UI | Tailwind CSS, Lucide, Tiptap |
| Testing | Node.js test runner, TypeScript, Playwright |
| Delivery | GitHub Actions, Vercel, Docker Compose |

## Run locally

### Requirements

- Node.js 24
- Yarn and Corepack
- Docker Desktop or Docker Engine

### Setup

~~~bash
cp .env.example .env
corepack enable
yarn install --frozen-lockfile
yarn db:up
yarn db:migrate
yarn dev
~~~

Open http://localhost:3005.

The local Docker Compose configuration exposes PostgreSQL on port **55433** and Redis on **6380** by default. Adjust the environment file and Compose configuration together when changing ports.

### Environment configuration

Start from **.env.example** and configure the values required by the services you intend to use. Common settings include:

- Database and Redis connection strings.
- Session secrets and administrative account bootstrap values.
- SMS and email provider credentials for OTP delivery.
- Object-storage credentials for persistent media.
- Cron and health-check secrets for operational jobs.

Never commit a real environment file, provider token, private key, or production credential. Values prefixed with **NEXT_PUBLIC_** are exposed to the browser.

> **Local seed warning:** the database seed command is optional and intended only for a disposable local database. It can replace existing sample data. Do not run it against production or a database containing data you need.

## Quality checks

The repository includes automated quality, integration, and browser-test workflows.

~~~bash
yarn typecheck
yarn test:unit
yarn test:e2e
yarn build
~~~

Useful CI entry points:

~~~bash
yarn ci:quality
yarn ci:integration
yarn ci:e2e
~~~

The main CI workflow provisions PostgreSQL and Redis, applies migrations, runs quality gates, and executes browser tests. Some integration and deployment workflows require secrets configured in GitHub or the deployment environment.

## Important implementation boundaries

- The payment workflow supports a mock provider for exercising the application flow. It does **not** move real money or replace a production payment gateway.
- SMS, email, Redis, database, and object-storage integrations require valid environment configuration.
- A private or unguessable administrative URL is only an additional barrier; it is not a replacement for strong credentials, MFA, rate limiting, and server-side authorization.

## Repository map

| Path | Responsibility |
|---|---|
| **app/** | Public routes, user workspace, admin workspace, and API routes |
| **lib/** | Authentication, domain logic, data access, media, payments, and maintenance |
| **prisma/** | Database schema, migrations, and seed/bootstrap utilities |
| **tests/** | Integration and browser test suites |
| **scripts/** | Quality gates, release checks, operational tools, and local development helpers |
| **.github/workflows/** | CI, backup verification, release, and operational workflows |

## معرفی فارسی

**رواج** یک پلتفرم فول‌استک برای کشف و معرفی محصولات دیجیتال ایران است. کاربران می‌توانند محصولات و سازندگان را پیدا کنند، محصول خود را معرفی کنند، نیاز خود را ثبت کنند و برای همکاری با دیگران ارتباط بگیرند. در کنار بخش عمومی، پنل کاربری و پنل مدیریتی برای اداره و پایش سرویس وجود دارد.

این پروژه با **Next.js، TypeScript، PostgreSQL، Prisma و Redis** توسعه داده شده و شامل احراز هویت OTP، مدیریت رسانه، تست خودکار، گردش‌کارهای CI و ابزارهای نگهداری عملیاتی است. درگاه پرداخت موجود در نسخهٔ فعلی آزمایشی است و تراکنش بانکی واقعی انجام نمی‌دهد.

---

**Engineering and product development:** Alireza Ruohi
