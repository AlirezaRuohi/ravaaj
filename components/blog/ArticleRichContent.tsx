import React from "react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { validateRichDoc, type RichNode } from "@/lib/blog/rich-document";

const inline=(node:RichNode,key:number):React.ReactNode=>{
  if(node.type==="text"){
    let element:React.ReactNode=node.text??"";
    for(const mark of node.marks??[]){
      if(mark.type==="bold")element=<strong key={key}>{element}</strong>;
      if(mark.type==="italic")element=<em key={key}>{element}</em>;
      if(mark.type==="strike")element=<s key={key}>{element}</s>;
      if(mark.type==="underline")element=<u key={key}>{element}</u>;
      if(mark.type==="code")element=<code key={key} dir="ltr">{element}</code>;
      if(mark.type==="link"){
        const href=String(mark.attrs?.href??"#");
        const external=/^https?:\/\//i.test(href);
        element=<a key={key} href={href} rel={external?"noopener noreferrer":undefined} target={external?"_blank":undefined}>{element}</a>;
      }
    }
    return element;
  }
  return renderNode(node,key);
};
function renderNode(node:RichNode,key:number):React.ReactNode{
  const c=(node.content??[]).map((n,i)=>inline(n,i));
  const attr=node.attrs??{};
  const dir=attr.dir==="ltr"?"ltr":"rtl";
  const align=["right","left","center","justify"].includes(String(attr.textAlign))?attr.textAlign as React.CSSProperties["textAlign"]:undefined;
  const common={key,dir,style:{textAlign:align}} as const;
  switch(node.type){
    case "doc":return <React.Fragment key={key}>{c}</React.Fragment>;
    case "paragraph":return <p {...common}>{c}</p>;
    case "heading":return Number(attr.level)===3?<h3 {...common}>{c}</h3>:Number(attr.level)===4?<h4 {...common}>{c}</h4>:Number(attr.level)===5?<h5 {...common}>{c}</h5>:Number(attr.level)===6?<h6 {...common}>{c}</h6>:<h2 {...common}>{c}</h2>;
    case "bulletList":return <ul key={key} className="list-disc pr-6">{c}</ul>;
    case "orderedList":return <ol key={key} start={Number(attr.start)||1} className="list-decimal pr-6">{c}</ol>;
    case "listItem":return <li key={key}>{c}</li>;
    case "blockquote":return <blockquote key={key} className="border-r-4 border-violet-400 pr-4">{c}</blockquote>;
    case "codeBlock":return <pre key={key} dir="ltr"><code>{c}</code></pre>;
    case "hardBreak":return <br key={key}/>;
    case "horizontalRule":return <hr key={key}/>;
    case "image":return <figure key={key}><RuntimeImage loading="lazy" src={String(attr.src)} alt={String(attr.alt??"")} className="max-w-full rounded-xl"/>{attr.title?<figcaption>{String(attr.title)}</figcaption>:null}</figure>;
    case "table":return <div key={key} className="my-5 overflow-x-auto"><table className="w-full border-collapse">{c}</table></div>;
    case "tableRow":return <tr key={key}>{c}</tr>;
    case "tableCell":return <td key={key} colSpan={Number(attr.colspan)||1} rowSpan={Number(attr.rowspan)||1} className="border border-violet-200 p-3">{c}</td>;
    case "tableHeader":return <th key={key} colSpan={Number(attr.colspan)||1} rowSpan={Number(attr.rowspan)||1} className="border border-violet-200 bg-violet-50 p-3">{c}</th>;
    case "taskList":return <ul key={key} className="list-none pr-0">{c}</ul>;
    case "taskItem":return <li key={key} className="flex items-start gap-2"><input type="checkbox" checked={attr.checked===true} readOnly aria-label="وضعیت کار"/><div>{c}</div></li>;
    default:return null;
  }
}
export function ArticleRichContent({document}:{document:RichNode}){
  const safe=validateRichDoc(document);
  return <div dir="rtl" lang="fa" className="space-y-5 leading-[inherit] [&_a]:text-violet-700 [&_a]:underline [&_img]:mx-auto">{renderNode(safe,0)}</div>;
}
