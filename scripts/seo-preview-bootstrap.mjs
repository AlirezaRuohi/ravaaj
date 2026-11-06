import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const requiredBranch = "seo/product-canonical-consistency-20261106";
const expectedProject = "prj_RvOY7Zu0cb9JQBI0fJzqLD9s2130";
const expectedFlag = "seo-pr209-fresh-db-once-20261106";
const slugs = [
  "promptly-ai-هوش-مصنوعی",
  "کوییز-آف-ترونز-quiz-of-thrones",
];

function assertPreviewIsolation() {
  if (
    process.env.RAVAAJ_SEO_PREVIEW_BOOTSTRAP !== expectedFlag ||
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== requiredBranch ||
    (process.env.VERCEL_PROJECT_ID && process.env.VERCEL_PROJECT_ID !== expectedProject)
  ) {
    throw new Error("SEO preview bootstrap is permitted only on the authorized Vercel preview branch.");
  }
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    const raw = process.env[key];
    if (!raw) throw new Error(`Missing ${key}; refusing to bootstrap.`);
    const url = new URL(raw);
    if (!["postgres:", "postgresql:"].includes(url.protocol)) {
      throw new Error(`${key} must be a direct PostgreSQL connection for this one-time bootstrap.`);
    }
  }
}

async function inspectEmptyDatabase(label, url) {
  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    const result = await db.$queryRawUnsafe(
      "SELECT current_database() AS name, count(*)::integer AS tables FROM pg_catalog.pg_tables WHERE schemaname = 'public' GROUP BY current_database()"
    );
    if (result.length !== 1 || result[0].tables !== 0) {
      throw new Error(`${label}: refusing to migrate an existing or nonempty database.`);
    }
    return result[0].name;
  } finally {
    await db.$disconnect();
  }
}

async function main() {
  assertPreviewIsolation();
  const [pooledName, directName] = await Promise.all([
    inspectEmptyDatabase("DATABASE_URL", process.env.DATABASE_URL),
    inspectEmptyDatabase("DIRECT_URL", process.env.DIRECT_URL),
  ]);
  if (pooledName !== directName) throw new Error("Pooled and direct database identities differ.");

  // Reuse the repository's passing CI migration flow. A historic migration
  // expects a specific creator; the CI script temporarily inserts the fixture,
  // runs Prisma migrations, and removes that fixture afterward.
  const migrated = spawnSync(process.execPath, ["scripts/ci-migrate-deploy.mjs"], {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
    timeout: 240000,
  });
  if (migrated.error) throw migrated.error;
  if (migrated.status !== 0) {
    throw new Error(`Prisma migration bootstrap failed (exit code ${migrated.status ?? "unknown"}).`);
  }

  const db = new PrismaClient();
  try {
    const site = "https://www.ravaaj.ir";
    const fixtures = [
      { slug: slugs[0], name: "Promptly AI — نمونه آزمایشی", kind: "saas" },
      { slug: slugs[1], name: "کوییز آف ترونز — نمونه آزمایشی", kind: "website" },
    ];
    // All records below are synthetic and belong only to the freshly
    // migrated empty preview database. No Production data is copied.
    for (const item of fixtures) {
      await db.product.create({
        data: {
          slug: item.slug,
          title: item.name,
          tagline: "نمونه ساختگی صرفاً برای آزمون سئو در Preview رواج",
          description: "این رکورد فقط برای آزمون Canonical، Schema و اسلاگ فارسی ساخته شده است.",
          category: "وب‌سایت و SaaS",
          kind: item.kind,
          stage: "launched",
          status: "published",
          coverImage: "/icons/ravaj2.svg",
          gallery: [{ src: "/icons/ravaj2.svg", alt: "تصویر آزمایشی محصول", title: "نمونه آزمایشی" }],
          creatorName: "سازنده آزمایشی",
          publishedAt: new Date(),
          metadata: {
            name: item.name,
            slug: item.slug,
            subCategory: "آزمایش SEO",
            problem: "آزمون بارگذاری صحیح صفحه محصول",
            solution: "اعتبارسنجی مسیر فارسی و داده ساختاریافته در محیط Preview",
            competitiveAdvantage: "داده کاملاً ساختگی و ایزوله",
            features: ["رندر HTML", "Canonical درست", "Schema محصول"],
            suitableFor: ["آزمون فنی Preview"],
            productInfo: [],
            faq: [{ question: "این محصول واقعی است؟", answer: "خیر، این یک رکورد آزمایشی است." }],
            introducedAt: "نمونه آزمایشی",
            lastUpdate: "نمونه آزمایشی",
            creator: {
              name: "سازنده آزمایشی", bio: "فقط داده تست", avatarText: "آز",
              rating: "—", followers: "۰", products: "۲", responseRate: "—", responseTime: "—"
            },
            stats: { supporters: "۰", followers: "۰", discussions: "۰", rank: "—" },
            badges: [], updates: [], discussions: [], reactions: [], similarProducts: [],
            gallery: [{ src: "/icons/ravaj2.svg", alt: "تصویر آزمایشی محصول", title: "نمونه آزمایشی" }],
            officialUrl: site,
          },
        },
      });
    }
    const seeded = await db.product.findMany({
      where: { slug: { in: slugs } },
      select: { slug: true, status: true },
    });
    if (seeded.length !== slugs.length || seeded.some((row) => row.status !== "published")) {
      throw new Error("Synthetic product fixture verification failed.");
    }
    const pending = await db.$queryRawUnsafe(
      "SELECT count(*)::integer AS count FROM _prisma_migrations WHERE finished_at IS NULL AND rolled_back_at IS NULL"
    );
    if (pending[0]?.count !== 0) throw new Error("Prisma migration history contains unfinished migrations.");
    console.log("SEO isolated preview bootstrap complete: migrations verified and two synthetic product fixtures inserted.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
