import { z } from "zod";

/** Stored as ProseMirror/Tiptap JSON, never as untrusted HTML. */
export type RichNode = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  content?: RichNode[];
};
const NODES = new Set(["doc","paragraph","heading","text","bulletList","orderedList","listItem","taskList","taskItem","blockquote","codeBlock","hardBreak","horizontalRule","image","table","tableRow","tableCell","tableHeader"]);
const MARKS = new Set(["bold","italic","strike","underline","code","link","textStyle","highlight"]);
const safeUrl = (s: string, image = false) => {
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return true;
  try { const u = new URL(s); return ["https:","http:"].includes(u.protocol) && Boolean(u.hostname) && (!image || s.length <= 1500); } catch { return false; }
};
export function validateRichDoc(input: unknown): RichNode {
  if (JSON.stringify(input ?? "").length > 250000) throw new Error("حجم متن مقاله بیش از حد مجاز است.");
  let total = 0;
  function walk(value: unknown, depth: number): RichNode {
    if (depth > 18 || ++total > 3500 || !value || typeof value !== "object" || Array.isArray(value)) throw new Error("ساختار متن مقاله نامعتبر است.");
    const o = value as Record<string, unknown>,type=o.type;
    if (typeof type !== "string" || !NODES.has(type)) throw new Error("نوع بلوک مقاله پشتیبانی نمی‌شود.");
    const attrs = o.attrs && typeof o.attrs === "object" && !Array.isArray(o.attrs) ? o.attrs as Record<string,unknown> : {};
    const clean: RichNode = { type };
    if (type === "text") {
      if (typeof o.text !== "string" || o.text.length > 6000) throw new Error("طول متن نامعتبر است.");
      clean.text = o.text;
    }
    if (["heading","orderedList","taskItem","image","tableCell","tableHeader","paragraph"].includes(type)) {
      const a: Record<string,unknown>={};
      if (type === "heading") a.level = Math.min(6,Math.max(2,Number(attrs.level)||2));
      if (type === "orderedList") a.start = Math.min(100000,Math.max(1,Number(attrs.start)||1));
      if (type === "taskItem") a.checked = attrs.checked === true;
      if (type === "paragraph" || type === "heading") {
        if (attrs.textAlign && ["left","right","center","justify"].includes(String(attrs.textAlign))) a.textAlign=attrs.textAlign;
        if (attrs.dir && ["rtl","ltr","auto"].includes(String(attrs.dir))) a.dir=attrs.dir;
      }
      if (type === "image") {
        const src=String(attrs.src??"");
        if (!safeUrl(src,true)) throw new Error("آدرس تصویر معتبر نیست.");
        a.src=src;a.alt=String(attrs.alt??"").slice(0,250);a.title=String(attrs.title??"").slice(0,250);
      }
      if (type === "tableCell" || type === "tableHeader") {
        a.colspan=Math.min(8,Math.max(1,Number(attrs.colspan)||1));
        a.rowspan=Math.min(25,Math.max(1,Number(attrs.rowspan)||1));
      }
      if(Object.keys(a).length)clean.attrs=a;
    }
    if (o.marks !== undefined) {
      if (!Array.isArray(o.marks) || o.marks.length > 12) throw new Error("فرمت متن نامعتبر است.");
      clean.marks=o.marks.map(m=>{
        if(!m||typeof m!=="object"||!MARKS.has(String(m.type)))throw new Error("قالب‌بندی متن پشتیبانی نمی‌شود.");
        const mark:{type:string;attrs?:Record<string,unknown>}={type:String(m.type)};
        if(mark.type==="link") {
          const href=String(m.attrs?.href??"");
          if(!safeUrl(href))throw new Error("لینک غیرمجاز است.");
          mark.attrs={href,target:"_blank",rel:"noopener noreferrer nofollow"};
        }
        if(mark.type==="textStyle" && /^#[0-9a-f]{6}$/i.test(String(m.attrs?.color??"")))mark.attrs={color:String(m.attrs.color)};
        return mark;
      });
    }
    if(o.content!==undefined){
      if(!Array.isArray(o.content) || o.content.length > 1500)throw new Error("تعداد بلوک‌های مقاله زیاد است.");
      clean.content=o.content.map(n=>walk(n,depth+1));
    }
    return clean;
  }
  const doc=walk(input,0);
  if(doc.type!=="doc" || !doc.content?.length) throw new Error("متن مقاله باید حداقل یک بلوک داشته باشد.");
  return doc;
}
export const richDocumentSchema = z.unknown().transform((x,ctx)=>{
  try{return validateRichDoc(x)}catch(error){ctx.addIssue({code:"custom",message:error instanceof Error?error.message:"متن نامعتبر است"});return z.NEVER;}
});

export type LegacySection={heading?:string;paragraphs:string[];links:{label:string;url:string}[]};
export function sectionsToRichDocument(sections: LegacySection[]):RichNode {
  const content:RichNode[]=[];
  for(const section of sections){
    if(section.heading)content.push({type:"heading",attrs:{level:2},content:[{type:"text",text:section.heading}]});
    for(const p of section.paragraphs)if(p.trim())content.push({type:"paragraph",content:[{type:"text",text:p}]});
    for(const link of section.links)if(safeUrl(link.url))content.push({type:"paragraph",content:[{type:"text",text:link.label,marks:[{type:"link",attrs:{href:link.url}}]}]});
  }
  return {type:"doc",content:content.length?content:[{type:"paragraph",content:[{type:"text",text:""}]}]};
}
function plainText(node:RichNode):string{return node.text??(node.content??[]).map(plainText).join(" ")}
export function richDocumentToSections(doc:RichNode):LegacySection[]{
  const sections:LegacySection[]=[];let current:LegacySection={heading:"",paragraphs:[],links:[]};
  for(const child of doc.content??[]){
    if(child.type==="heading" && Number(child.attrs?.level)===2){
      if(current.paragraphs.length || current.heading)sections.push(current);
      current={heading:plainText(child).slice(0,180),paragraphs:[],links:[]};
    }else{
      const text=plainText(child).trim();
      if(text)current.paragraphs.push(text.slice(0,6000));
    }
  }
  if(current.paragraphs.length||current.heading)sections.push(current);
  if(!sections.length) sections.push({heading:"",paragraphs:[""],links:[]});
  return sections.slice(0,40).map(s=>({...s,paragraphs:s.paragraphs.slice(0,30)}));
}
