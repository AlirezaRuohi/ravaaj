"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Image } from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import Typography from "@tiptap/extension-typography";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { createLowlight, common } from "lowlight";
import {
  Bold, Italic, Strikethrough, List, ListOrdered, Quote, Code2, Table2,
  ImagePlus, Link2, Undo2, Redo2, AlignRight, AlignLeft, AlignCenter,
  Minus, Heading2, Heading3, Heading4, Eye, EyeOff,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { validateRichDoc, type RichNode } from "@/lib/blog/rich-document";

type Props={value:RichNode;onChange:(value:RichNode)=>void;readonly?:boolean};
const lowlight=createLowlight(common);
const BlockDirection=Extension.create({
  name:"ravaajBlockDirection",
  addGlobalAttributes(){return [{types:["paragraph","heading"],attributes:{dir:{default:"rtl",parseHTML:(element:HTMLElement)=>element.getAttribute("dir")||"rtl",renderHTML:(attributes:Record<string,unknown>)=>({dir:attributes.dir==="ltr"?"ltr":"rtl"})}}}];},
});
const extensions=[
  StarterKit.configure({codeBlock:false,link:{openOnClick:false,autolink:true,defaultProtocol:"https"}}),
  Image.configure({allowBase64:false,inline:false}),
  TableKit.configure({table:{resizable:true}}),
  TextAlign.configure({types:["heading","paragraph"]}),
  Placeholder.configure({placeholder:"داستانت را اینجا بنویس…"}),
  CharacterCount,
  Typography,
  BlockDirection,
  CodeBlockLowlight.configure({lowlight}),
];

export function PersianArticleEditor({value,onChange,readonly=false}:Props){
  const [preview,setPreview]=useState(false);
  const lastEmitted=useRef("");
  const editor=useEditor({
    immediatelyRender:false,
    extensions,
    content:value,
    editable:!readonly,
    editorProps:{attributes:{class:"ravaaj-tiptap-content",dir:"rtl",lang:"fa",role:"textbox","aria-label":"متن مقاله"}},
    onUpdate:({editor})=>{
      try { const doc=validateRichDoc(editor.getJSON());lastEmitted.current=JSON.stringify(doc);onChange(doc); }catch{/* Invalid interim selection is not persisted. */}
    },
  });
  useEffect(()=>{
    if(!editor)return;
    const incoming=JSON.stringify(value);
    if(incoming === lastEmitted.current) return;
    if(JSON.stringify(editor.getJSON())!==incoming)editor.commands.setContent(value,{emitUpdate:false});
    lastEmitted.current=incoming;
  },[editor,value]);
  const count=editor?.storage.characterCount.characters()??0;
  const buttons=useMemo(()=>[
    {title:"تیتر دو",icon:Heading2,active:()=>editor?.isActive("heading",{level:2}),action:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
    {title:"تیتر سه",icon:Heading3,active:()=>editor?.isActive("heading",{level:3}),action:()=>editor?.chain().focus().toggleHeading({level:3}).run()},
    {title:"تیتر چهار",icon:Heading4,active:()=>editor?.isActive("heading",{level:4}),action:()=>editor?.chain().focus().toggleHeading({level:4}).run()},
    {title:"پررنگ",icon:Bold,active:()=>editor?.isActive("bold"),action:()=>editor?.chain().focus().toggleBold().run()},
    {title:"مورب",icon:Italic,active:()=>editor?.isActive("italic"),action:()=>editor?.chain().focus().toggleItalic().run()},
    {title:"خط‌خورده",icon:Strikethrough,active:()=>editor?.isActive("strike"),action:()=>editor?.chain().focus().toggleStrike().run()},
    {title:"فهرست نقطه‌ای",icon:List,active:()=>editor?.isActive("bulletList"),action:()=>editor?.chain().focus().toggleBulletList().run()},
    {title:"فهرست عددی",icon:ListOrdered,active:()=>editor?.isActive("orderedList"),action:()=>editor?.chain().focus().toggleOrderedList().run()},
    {title:"نقل قول",icon:Quote,active:()=>editor?.isActive("blockquote"),action:()=>editor?.chain().focus().toggleBlockquote().run()},
    {title:"کد",icon:Code2,active:()=>editor?.isActive("codeBlock"),action:()=>editor?.chain().focus().toggleCodeBlock().run()},
    {title:"راست‌چین",icon:AlignRight,active:()=>false,action:()=>editor?.chain().focus().setTextAlign("right").run()},
    {title:"وسط‌چین",icon:AlignCenter,active:()=>false,action:()=>editor?.chain().focus().setTextAlign("center").run()},
    {title:"چپ‌چین",icon:AlignLeft,active:()=>false,action:()=>editor?.chain().focus().setTextAlign("left").run()},
    {title:"جدول",icon:Table2,active:()=>editor?.isActive("table"),action:()=>editor?.chain().focus().insertTable({rows:3,cols:3,withHeaderRow:true}).run()},
    {title:"جداکننده",icon:Minus,active:()=>false,action:()=>editor?.chain().focus().setHorizontalRule().run()},
    {title:"بازگردانی",icon:Undo2,active:()=>false,action:()=>editor?.chain().focus().undo().run()},
    {title:"تکرار",icon:Redo2,active:()=>false,action:()=>editor?.chain().focus().redo().run()},
  ],[editor]);
  function setDirection(dir:"rtl"|"ltr"){
    if(!editor)return;
    const type=editor.isActive("heading")?"heading":"paragraph";
    editor.chain().focus().updateAttributes(type,{dir}).run();
  }
  function link(){
    if(!editor)return;
    const href=window.prompt("آدرس لینک (https:// یا /):",editor.getAttributes("link").href||"");
    if(href===null)return;
    if(!href){editor.chain().focus().unsetLink().run();return;}
    if(!(/^\//.test(href)&&!href.startsWith("//"))&&!/^https?:\/\/[^\s]+$/i.test(href)){window.alert("آدرس لینک معتبر نیست.");return;}
    editor.chain().focus().extendMarkRange("link").setLink({href}).run();
  }
  function image(){
    if(!editor)return;
    const src=window.prompt("نشانی تصویر آپلودشده در کتابخانه رسانه (https:// یا /):");
    if(!src)return;
    if(!(/^\//.test(src)&&!src.startsWith("//"))&&!/^https?:\/\/[^\s]+$/i.test(src)){window.alert("آدرس تصویر معتبر نیست.");return;}
    const alt=window.prompt("متن جایگزین تصویر برای دسترس‌پذیری و SEO:")||"";
    editor.chain().focus().setImage({src,alt}).run();
  }
  if(!editor)return <div className="min-h-64 animate-pulse rounded-2xl bg-violet-50" aria-label="بارگذاری ویرایشگر" />;
  return <div dir="rtl" lang="fa" className="overflow-hidden rounded-2xl border border-violet-200 bg-white shadow-sm">
    {!readonly&&<div role="toolbar" aria-label="ابزارهای ویرایش متن" className="flex flex-wrap items-center gap-1 border-b border-violet-100 bg-slate-50 p-2">
      {buttons.map(b=><button key={b.title} type="button" title={b.title} aria-label={b.title} aria-pressed={Boolean(b.active())} onClick={b.action} className={"grid h-9 w-9 place-items-center rounded-lg transition "+(b.active()?"bg-violet-700 text-white":"text-slate-600 hover:bg-violet-100")}><b.icon size={17}/></button>)}
      <button type="button" onClick={()=>setDirection("rtl")} title="جهت فارسی (RTL)" aria-label="جهت نوشتن راست‌به‌چپ" className="rounded-lg px-2 py-2 text-xs font-black hover:bg-violet-100">RTL</button>
      <button type="button" onClick={()=>setDirection("ltr")} title="جهت انگلیسی (LTR)" aria-label="جهت نوشتن چپ‌به‌راست" className="rounded-lg px-2 py-2 text-xs font-black hover:bg-violet-100">LTR</button>
      <button type="button" onClick={link} title="لینک" aria-label="افزودن لینک" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-violet-100"><Link2 size={17}/></button>
      <button type="button" onClick={image} title="تصویر" aria-label="افزودن تصویر" className="grid h-9 w-9 place-items-center rounded-lg hover:bg-violet-100"><ImagePlus size={17}/></button>
      <button type="button" onClick={()=>setPreview(x=>!x)} title="پیش‌نمایش بدون نوار ابزار" className="mr-auto inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-bold hover:bg-violet-100">{preview?<EyeOff size={16}/>:<Eye size={16}/>} {preview?"ویرایش":"پیش‌نمایش"}</button>
    </div>}
    <div className={preview?"pointer-events-none bg-white":"bg-white"}><EditorContent editor={editor}/></div>
    <div className="flex items-center justify-between border-t border-violet-100 px-4 py-2 text-xs text-slate-500"><span>فارسی و انگلیسی • پشتیبانی RTL / LTR</span><span>{count.toLocaleString("fa-IR")} نویسه</span></div>
    <style jsx global>{`
      .ravaaj-tiptap-content {min-height:370px; padding:24px; font-size:15px; line-height:2.25; color:#252238; outline:none; overflow-wrap:anywhere}
      .ravaaj-tiptap-content h2 {font-weight:900;font-size:1.65rem;line-height:1.7;margin:1.3em 0 .45em}
      .ravaaj-tiptap-content h3 {font-weight:850;font-size:1.35rem;margin:1.1em 0 .4em}
      .ravaaj-tiptap-content h4 {font-weight:800;font-size:1.15rem;margin:1em 0 .3em}
      .ravaaj-tiptap-content p {margin:.45em 0}
      .ravaaj-tiptap-content ul {list-style:disc;padding-right:1.8em}
      .ravaaj-tiptap-content ol {list-style:decimal;padding-right:1.8em}
      .ravaaj-tiptap-content blockquote {border-right:3px solid #8b5cf6;padding:8px 18px;background:#f5f3ff;border-radius:8px}
      .ravaaj-tiptap-content pre {direction:ltr;text-align:left;white-space:pre-wrap;background:#17142d;color:#f3efff;padding:18px;border-radius:12px;overflow:auto}
      .ravaaj-tiptap-content table {border-collapse:collapse;width:100%;table-layout:fixed;overflow:auto}
      .ravaaj-tiptap-content th,.ravaaj-tiptap-content td {border:1px solid #ddd6fe;padding:8px;text-align:start;min-width:70px}
      .ravaaj-tiptap-content th {background:#f5f3ff}
      .ravaaj-tiptap-content a {color:#6d28d9;text-decoration:underline}
      .ravaaj-tiptap-content img {max-width:100%;height:auto;border-radius:12px;margin:1em auto}
      .ravaaj-tiptap-content p.is-editor-empty:first-child::before {content:attr(data-placeholder);color:#aaa;float:right;pointer-events:none;height:0}
    `}</style>
  </div>;
}
