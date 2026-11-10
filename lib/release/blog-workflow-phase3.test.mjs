import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const source=(p)=>readFileSync(new URL(`../../${p}`,import.meta.url),"utf8");

test("phase 3 migration adds scheduled and review timestamps and protects states",()=>{
 const sql=source("prisma/migrations/20261106223000_article_workflow_phase3/migration.sql");
 const schema=source("prisma/schema.prisma");
 for(const field of ["scheduledAt","reviewedAt","reviewedByAdminId"])assert.ok(schema.includes(field));
 for(const state of ["in_review","approved","scheduled"])assert.ok(sql.includes(`'${state}'`));
 assert.match(sql,/CREATE INDEX "articles_status_scheduledAt_idx"/);
});
test("publication workflow has dedicated API and publishing privileges",()=>{
 const api=source("app/api/admin/blog/[id]/workflow/route.ts");
 const store=source("lib/blog/article-store.ts");
 assert.match(api,/articles\.publish/);assert.match(api,/articles\.manage/);
 assert.match(api,/needsPublishingPrivilege/);
 assert.match(store,/transitionArticleStatus/);
 assert.match(store,/articlePublicWhere/);
 assert.match(store,/isArticlePublic/);
 assert.match(store,/تغییر وضعیت مقاله فقط از مسیر گردش‌کار انتشار مجاز است/);
});
test("preview stays protected and unpublished work never leaks through public fallback",()=>{
 const preview=source("app/admin/articles/[id]/preview/page.tsx");
 const store=source("lib/blog/article-store.ts");
 assert.match(preview,/getAdminSession/);
 assert.match(preview,/hasPermission/);
 assert.match(preview,/ArticleRichContent/);
 assert.doesNotMatch(store,/serving legacy articles/);
});
test("article media reuses protected admin processing and library without unsafe direct blob upload",()=>{
 const client=source("components/blog/ArticleMediaLibrary.tsx");
 const upload=source("app/api/admin/blog/media/upload/route.ts");
 const list=source("app/api/admin/blog/media/route.ts");
 assert.match(client,/FileDropPasteArea/);
 assert.match(client,/xhr\.upload\.onprogress/);
 assert.match(upload,/saveAdminUpload/);
 assert.match(upload,/articles\.manage/);
 assert.match(list,/publicVisibility:"public"/);
});
