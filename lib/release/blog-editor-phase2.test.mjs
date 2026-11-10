import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(p)=>readFileSync(new URL(`../../${p}`,import.meta.url),"utf8");
test("phase 2 editor is Tiptap and supports Persian RTL with JSON persistence",()=>{
 const page=read("app/blog-admin/_components/BlogAdminClient.tsx");
 const editor=read("components/blog/PersianArticleEditor.tsx");
 const store=read("lib/blog/article-store.ts");
 assert.match(page, /PersianArticleEditor/);
 assert.match(editor, /dir="rtl"/);
 assert.match(editor, /Tiptap|tiptap/i);
 assert.match(editor, /TableKit/);
 assert.match(editor, /CodeBlockLowlight/);
 assert.match(store, /tiptap-v1/);
 assert.match(store, /richDocumentSchema/);
 assert.match(read("app/blog\/\[slug\]\/page.tsx"), /ArticleRichContent/);
});
test("public rendering checks rich node allowlist and never renders raw HTML",()=>{
 const renderer=read("components/blog/ArticleRichContent.tsx");
 const validation=read("lib/blog/rich-document.ts");
 assert.match(renderer,/validateRichDoc/);
 assert.doesNotMatch(renderer,/dangerouslySetInnerHTML/);
 assert.match(validation,/NODES = new Set/);
 assert.match(validation,/safeUrl/);
});
test("dependencies have consistent lockfile entries",()=>{
 const pkg=JSON.parse(read("package.json"));
 const lock=read("yarn.lock");
 for(const [name,version] of Object.entries(pkg.dependencies).filter(([key])=>key.startsWith("@tiptap/"))){
   assert.equal(version,"3.31.3");
   assert.ok(lock.includes(`${name}@${version}`),`Lock missing ${name}`);
 }
});

test("phase 2 protects unsaved drafts and allows per-block writing direction",()=>{
 const admin=read("app/blog-admin/_components/BlogAdminClient.tsx");
 const editor=read("components/blog/PersianArticleEditor.tsx");
 assert.match(admin,/window\.localStorage\.setItem/);
 assert.match(admin,/پیش‌نویس ذخیره‌شده/);
 assert.match(admin,/window\.localStorage\.removeItem/);
 assert.match(editor,/BlockDirection/);
 assert.match(editor,/setDirection\("ltr"\)/);
 assert.match(editor,/setDirection\("rtl"\)/);
 assert.match(editor,/lastEmitted/);
});
