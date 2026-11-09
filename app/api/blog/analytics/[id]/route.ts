import { NextResponse } from "next/server";
import { articleEventSchema, ARTICLE_VISITOR_COOKIE, visitorCookiePattern, newVisitorToken, isAutomatedArticleRequest, isSameOriginAnalyticsRequest } from "@/lib/blog/article-analytics-policy";
import { recordArticleView, recordArticleInternalClick, updateArticleReading } from "@/lib/blog/article-analytics";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeLocalBurstLimit, consumeRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const runtime="nodejs";
export const dynamic="force-dynamic";

const respond=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"no-store"}});
function visitorFromCookie(request:Request) {
  const segment=request.headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(ARTICLE_VISITOR_COOKIE+"="));
  const value=segment?.slice(ARTICLE_VISITOR_COOKIE.length+1)??"";
  return visitorCookiePattern.test(value)?value:null;
}
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  if(!isSameOriginAnalyticsRequest(request))return respond({ok:false},403);
  if(isAutomatedArticleRequest(request.headers.get("user-agent")??"",request.headers))return new Response(null,{status:204,headers:{"Cache-Control":"no-store"}});
  if(!request.headers.get("content-type")?.startsWith("application/json"))return respond({ok:false},415);
  const {id}=await params;
  if(!/^BLOG-[\w-]{1,100}$/.test(id))return respond({ok:false},404);
  const ip=getClientIp(request);
  const local=consumeLocalBurstLimit({namespace:"article-analytics",identifier:ip,limit:35,windowSeconds:60});
  if(!local.allowed)return respond({ok:false},429);
  const bounded=await readBoundedJsonObject(request,1200);
  if(!bounded.ok)return respond({ok:false,message:bounded.message},bounded.status);
  const parsed=articleEventSchema.safeParse(bounded.value);
  if(!parsed.success)return respond({ok:false},400);
  try{
    const limit=await consumeRateLimit({namespace:"article-analytics",identifier:ip,limit:240,windowSeconds:60});
    if(!limit.allowed)return respond({ok:false},429);
    let visitor=visitorFromCookie(request);
    if(parsed.data.kind!=="view" && !visitor)return respond({ok:false},409);
    if(!visitor)visitor=newVisitorToken();
    let ok=false;
    if(parsed.data.kind==="view")ok=await recordArticleView(id,visitor,parsed.data.referrer,request.headers.get("x-forwarded-host")||request.headers.get("host")||"");
    if(parsed.data.kind==="progress")ok=await updateArticleReading(id,visitor,parsed.data);
    if(parsed.data.kind==="internal_click")ok=await recordArticleInternalClick(id,visitor);
    if(!ok)return respond({ok:false},parsed.data.kind==="view"?404:409);
    const response=respond({ok:true});
    if(parsed.data.kind==="view" && !visitorFromCookie(request)){
      response.cookies.set(ARTICLE_VISITOR_COOKIE,visitor,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/"});
    }
    return response;
  }catch(error){
    console.error("[blog-analytics] event ingestion error",error instanceof Error?error.name:"unknown");
    return respond({ok:false},503);
  }
}
