import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

function source(path) {
  return readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
}

test("article CMS lives inside the existing admin layout and has a dedicated route policy", () => {
  const config = source("app/admin/_lib/admin-config.ts");
  const rbac = source("lib/auth/admin-rbac.ts");
  const shell = source("app/admin/_components/AdminShell.tsx");
  const index = source("app/admin/articles/page.tsx");
  const create = source("app/admin/articles/new/page.tsx");
  const edit = source("app/admin/articles/[id]/page.tsx");
  assert.match(config, /slug: "articles"/);
  assert.match(rbac, /articles: \{ title: "مقالات مجله"/);
  assert.match(shell, /articles: BookOpenText/);
  assert.match(index, /mode="list"/);
  assert.match(create, /articles\.manage/);
  assert.match(edit, /articles\.manage/);
});

test("article APIs enforce article permissions rather than borrowing product or growth privileges", () => {
  for (const path of ["app/api/admin/blog/route.ts", "app/api/admin/blog/[id]/route.ts"]) {
    const api = source(path);
    assert.match(api, /READ_PERMISSIONS = \["articles\.view", "articles\.manage"\]/);
    assert.match(api, /WRITE_PERMISSIONS = \["articles\.manage"\]/);
    assert.doesNotMatch(api, /products\.edit_review/);
  }
});

test("legacy deletion creates an archived tombstone and can be restored without losing its slug", () => {
  const articleStore = source("lib/blog/article-store.ts");
  const archive = source("lib/admin/deletion-archive-extended.ts");
  assert.match(archive, /archiveLegacyBlogArticle\(id, actor, reason\.trim\(\)\)/);
  assert.match(articleStore, /export async function archiveLegacyBlogArticle/);
  assert.match(articleStore, /entity: "deletionArchive"/);
  assert.match(articleStore, /recordId: `blog:\$\{newId\}`/);
  assert.match(articleStore, /status: "removed", riskLevel: "low"/);
  assert.match(articleStore, /recordStatus: "published"/);
  assert.match(articleStore, /Prisma\.TransactionIsolationLevel\.Serializable/);
  assert.doesNotMatch(archive, /مقاله قدیمی ثابت از مسیر مدیریت ویرایش می‌شود/);
});

test("published articles are hidden when a managed tombstone shadows their legacy slug", () => {
  const articleStore = source("lib/blog/article-store.ts");
  assert.match(articleStore, /const shadowed = shadowedLegacySlugs\(managed\)/);
  assert.match(articleStore, /\.filter\(\(article\) => !shadowed\.has\(article\.slug\)\)/);
  assert.match(articleStore, /exact\.status === "published" \? exact : null/);
});

test("management list provides archive action, editable error details, and keeps old admin URLs working", () => {
  const client = source("app/blog-admin/_components/BlogAdminClient.tsx");
  assert.match(client, /function removeFromList\(/);
  assert.match(client, /basePath = "\/admin\/articles"/);
  assert.match(client, /response\.fields/);
  assert.match(client, /بایگانی/);
  assert.match(source("app/blog-admin/page.tsx"), /redirect\("\/admin\/articles"\)/);
});
