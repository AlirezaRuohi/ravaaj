import assert from "node:assert/strict";
import test from "node:test";
import { sectionsToRichDocument, validateRichDoc, richDocumentToSections } from "@/lib/blog/rich-document";

test("Persian legacy articles are migrated to valid structured Tiptap documents without losing their writing",()=>{
 const sections=[{heading:"راهنمای راه‌اندازی",paragraphs:["این یک پاراگراف فارسی است که English words دارد."],links:[{label:"محصولات رواج",url:"/products"}]}];
 const doc=validateRichDoc(sectionsToRichDocument(sections));
 assert.equal(doc.type,"doc");
 assert.equal(doc.content?.[0]?.type,"heading");
 assert.match(JSON.stringify(doc),/راهنمای راه‌اندازی/);
 assert.match(JSON.stringify(doc),/محصولات رواج/);
 assert.ok(richDocumentToSections(doc).some(x=>x.paragraphs.some(y=>y.includes("English words"))));
});
test("rich content preserves tables, marks and image alt text",()=>{
 const doc=validateRichDoc({type:"doc",content:[
 {type:"heading",attrs:{level:2,dir:"rtl"},content:[{type:"text",text:"جدول ویژگی‌ها"}]},
 {type:"paragraph",content:[{type:"text",text:"متن فارسی",marks:[{type:"bold"}]},{type:"text",text:"لینک",marks:[{type:"link",attrs:{href:"https://ravaaj.ir"}}]}]},
 {type:"table",content:[{type:"tableRow",content:[{type:"tableCell",content:[{type:"paragraph",content:[{type:"text",text:"ستون"}]}]}]}]},
 {type:"image",attrs:{src:"/media/image.png",alt:"تصویر فارسی"}}
 ]});
 assert.equal(doc.content?.[2]?.type,"table");
 assert.equal(doc.content?.[3]?.attrs?.alt,"تصویر فارسی");
});
test("unsafe and oversized article payloads are rejected",()=>{
 for(const src of ["javascript:alert(1)","data:image/svg+xml,foo","//evil.test"]){
 assert.throws(()=>validateRichDoc({type:"doc",content:[{type:"image",attrs:{src}}]}));
 }
 assert.throws(()=>validateRichDoc({type:"doc",content:[{type:"iframe",attrs:{src:"https://x.test"}}]}));
 assert.throws(()=>validateRichDoc({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"x".repeat(6001)}]}]}));
 assert.throws(()=>validateRichDoc({type:"doc",content:[{type:"text",text:"click",marks:[{type:"link",attrs:{href:"javascript:alert(1)"}}]}]}));
});
