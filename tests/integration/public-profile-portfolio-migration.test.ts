import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const userId = "portfolio-fixture-" + suffix;
const username = ("profile_" + suffix).slice(0, 24);
let prisma: typeof import("@/lib/db/prisma").prisma;

before(async () => {
  if (!enabled) return;
  ({ prisma } = await import("@/lib/db/prisma"));
});

after(async () => {
  if (!enabled || !prisma) return;
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.$disconnect();
});

test("SQL migration preserves legacy records and explicit empty arrays on repeat execution", { skip: !enabled }, async () => {
  const sql = readFileSync(
    new URL("../../prisma/migrations/20261008021500_person_public_portfolio_links/migration.sql", import.meta.url),
    "utf8",
  ).trim();
  const steps = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
  assert.equal(steps.length, 2);

  await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(
      'CREATE TEMP TABLE "user_public_profiles" ("id" TEXT PRIMARY KEY, "portfolioUrl" TEXT) ON COMMIT DROP',
    );
    await tx.$executeRawUnsafe(
      'INSERT INTO pg_temp."user_public_profiles" ("id","portfolioUrl") VALUES (' +
      "'old', 'https://example.com/legacy'), ('empty', ''), ('null', NULL)",
    );
    for (const statement of steps) await tx.$executeRawUnsafe(statement);
    type Row = { id: string; portfolioLinks: unknown };
    const rows = await tx.$queryRawUnsafe<Row[]>(
      'SELECT "id", "portfolioLinks" FROM pg_temp."user_public_profiles" ORDER BY "id"',
    );
    const byId = new Map(rows.map((row) => [row.id, row.portfolioLinks]));
    assert.deepEqual(byId.get("old"), [{ id: "legacy", title: "", url: "https://example.com/legacy" }]);
    assert.deepEqual(byId.get("empty"), []);
    assert.deepEqual(byId.get("null"), []);
    await tx.$executeRawUnsafe(
      'UPDATE pg_temp."user_public_profiles" SET "portfolioLinks" = ' +
      "'[{\"id\":\"new\",\"title\":\"جدید\",\"url\":\"https://example.org/new\"}]'::jsonb " +
      "WHERE \"id\" = 'old'",
    );
    for (const statement of steps) await tx.$executeRawUnsafe(statement);
    const afterRepeat = await tx.$queryRawUnsafe<Row[]>(
      'SELECT "id", "portfolioLinks" FROM pg_temp."user_public_profiles" ORDER BY "id"',
    );
    const result = new Map(afterRepeat.map((row) => [row.id, row.portfolioLinks]));
    assert.deepEqual(result.get("old"), [{ id: "new", title: "جدید", url: "https://example.org/new" }]);
    assert.deepEqual(result.get("empty"), []);
    assert.deepEqual(result.get("null"), []);
  });
});

test("profile data uses typed multiple links and keeps headline/visibility independent", { skip: !enabled }, async () => {
  const { PublicProfileVisibility } = await import("@prisma/client");
  const { getPublicPersonProfileByUsername } = await import("@/lib/public-profiles/people");
  const { normalizePublicPortfolioLinks } = await import("@/lib/public-profiles/validation");
  const links = [
    { id: "one", title: "نمونه اول", url: "https://example.org/one" },
    { id: "two", title: "", url: "https://example.org/two" },
  ];
  await prisma.user.create({ data: { id: userId, username, name: "نام آزمایشی" } });
  await prisma.userPublicProfile.create({
    data: {
      userId, displayName: "نام عمومی",
      headline: "عنوان کوتاه فارسی برای آزمایش", bio: "متن آزمایشی",
      portfolioUrl: links[0].url, portfolioLinks: links,
      followAccountIdentity: true, visibility: PublicProfileVisibility.public,
    },
  });
  const publicPerson = await getPublicPersonProfileByUsername(username);
  assert.ok(publicPerson);
  assert.equal(publicPerson.profile.headline, "عنوان کوتاه فارسی برای آزمایش");
  assert.deepEqual(publicPerson.profile.portfolioLinks, links);
  await prisma.userPublicProfile.update({
    where: { userId },
    data: { portfolioUrl: null, portfolioLinks: [], visibility: PublicProfileVisibility.unlisted },
  });
  const stored = await prisma.userPublicProfile.findUniqueOrThrow({ where: { userId } });
  assert.deepEqual(normalizePublicPortfolioLinks(stored.portfolioLinks, stored.portfolioUrl), []);
  await prisma.userPublicProfile.update({
    where: { userId }, data: { visibility: PublicProfileVisibility.private },
  });
  assert.equal(await getPublicPersonProfileByUsername(username), null);
});
