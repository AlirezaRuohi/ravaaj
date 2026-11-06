import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";

export const ARTICLE_VISITOR_COOKIE = "ravaaj_article_session";
export const visitorCookiePattern = /^[a-f0-9]{40}$/;
export const articleEventSchema = z.discriminatedUnion("kind", [
  z.object({ kind:z.literal("view"), referrer:z.string().max(800).optional() }).strict(),
  z.object({ kind:z.literal("progress"), seconds:z.number().int().min(0).max(1800), depth:z.number().int().min(0).max(100), completed:z.boolean() }).strict(),
  z.object({ kind:z.literal("internal_click") }).strict(),
]);
export type ArticleEventInput = z.infer<typeof articleEventSchema>;

export function newVisitorToken() { return randomBytes(20).toString("hex"); }
export function hashVisitorToken(token:string) { return createHash("sha256").update("ravaaj-article-v1:"+token).digest("hex"); }
export function utcArticleDay(now=new Date()) {return new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));}
export function isAutomatedArticleRequest(agent:string,headers?:Headers) {
  if (!agent || /bot\b|crawler|spider|slurp|headless|prerender|lighthouse|pagespeed|uptimerobot|curl|wget|python-requests|axios|playwright|puppeteer|facebookexternalhit|googleinspections|whatsapp|telegrambot|preview/i.test(agent)) return true;
  if (headers?.get("purpose")==="prefetch" || headers?.get("x-middleware-prefetch")==="1")return true;
  return false;
}
export function isSameOriginAnalyticsRequest(request:Request) {
  const host=request.headers.get("x-forwarded-host")||request.headers.get("host");
  const origin=request.headers.get("origin");
  if (!host)return false;
  if (origin) {
    try {if(new URL(origin).host!==host)return false;}catch{return false;}
  }
  const site=request.headers.get("sec-fetch-site");
  return !site || ["same-origin","none"].includes(site);
}
const SOCIAL=/^(t\.co|twitter\.com|x\.com|facebook\.com|m\.facebook\.com|instagram\.com|linkedin\.com|reddit\.com|t\.me|telegram\.me|wa\.me|pinterest\.com)$/;
const SEARCH=/^(google\.[a-z.]+|bing\.com|search\.yahoo\.com|duckduckgo\.com|yandex\.[a-z.]+|baidu\.com)$/;
export function classifyArticleReferrer(referrer:string|undefined,siteHost:string) {
  if(!referrer)return {source:"direct",host:""};
  try{
    const link=new URL(referrer);
    if(!["http:","https:"].includes(link.protocol))return {source:"direct",host:""};
    const host=link.hostname.toLowerCase().replace(/^www\./,"").slice(0,120);
    const self=siteHost.toLowerCase().split(":")[0].replace(/^www\./,"");
    if(host===self || ["ravaaj.ir","rawag.ir"].includes(host))return {source:"internal",host:""};
    if(SEARCH.test(host))return {source:"search",host};
    if(SOCIAL.test(host))return {source:"social",host};
    return {source:"referral",host};
  }catch{return {source:"direct",host:""};}
}
