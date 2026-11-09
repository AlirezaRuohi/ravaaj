import assert from "node:assert/strict";
import test from "node:test";
import { articleEventSchema, classifyArticleReferrer, hashVisitorToken, isAutomatedArticleRequest, isSameOriginAnalyticsRequest, newVisitorToken, utcArticleDay, visitorCookiePattern } from "@/lib/blog/article-analytics-policy";

test("article visit token is random, cookie-safe and anonymized",()=>{
 const a=newVisitorToken(),b=newVisitorToken();
 assert.match(a,visitorCookiePattern);
 assert.notEqual(a,b);
 assert.equal(hashVisitorToken(a),hashVisitorToken(a));
 assert.notEqual(hashVisitorToken(a),a);
 assert.notEqual(hashVisitorToken(a),hashVisitorToken(b));
});
test("search, social, internal, referral and direct sources strip full URLs",()=>{
 assert.deepEqual(classifyArticleReferrer("https://www.google.com/search?q=secret","www.ravaaj.ir"),{source:"search",host:"google.com"});
 assert.deepEqual(classifyArticleReferrer("https://t.me/channel/post","ravaaj.ir"),{source:"social",host:"t.me"});
 assert.deepEqual(classifyArticleReferrer("https://ravaaj.ir/blog","www.ravaaj.ir"),{source:"internal",host:""});
 assert.deepEqual(classifyArticleReferrer("https://example.org/path?private=yes","ravaaj.ir"),{source:"referral",host:"example.org"});
 assert.deepEqual(classifyArticleReferrer("javascript:alert(1)","ravaaj.ir"),{source:"direct",host:""});
 assert.deepEqual(classifyArticleReferrer(undefined,"ravaaj.ir"),{source:"direct",host:""});
});
test("robots, prefetch and cross-origin measurement requests are excluded",()=>{
 assert.equal(isAutomatedArticleRequest("Googlebot/2.1"),true);
 assert.equal(isAutomatedArticleRequest("Mozilla/5.0 Chrome/130.0"),false);
 const req=new Request("https://ravaaj.ir/api/blog/analytics/BLOG-1",{headers:{host:"ravaaj.ir",origin:"https://evil.test","sec-fetch-site":"cross-site"}});
 assert.equal(isSameOriginAnalyticsRequest(req),false);
 const good=new Request("https://ravaaj.ir/api/blog/analytics/BLOG-1",{headers:{host:"ravaaj.ir",origin:"https://ravaaj.ir","sec-fetch-site":"same-origin"}});
 assert.equal(isSameOriginAnalyticsRequest(good),true);
});
test("event validation bounds time, scroll and extra payloads",()=>{
 assert.equal(articleEventSchema.safeParse({kind:"view",referrer:"https://example.org"}).success,true);
 assert.equal(articleEventSchema.safeParse({kind:"progress",seconds:120,depth:95,completed:true}).success,true);
 assert.equal(articleEventSchema.safeParse({kind:"progress",seconds:999999,depth:95,completed:true}).success,false);
 assert.equal(articleEventSchema.safeParse({kind:"internal_click",url:"https://secret.test"}).success,false);
 assert.equal(utcArticleDay(new Date("2026-11-07T23:40:00Z")).toISOString(),"2026-11-07T00:00:00.000Z");
});
