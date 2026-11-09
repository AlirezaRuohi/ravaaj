import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";

const enabled=process.env.RUN_DB_INTEGRATION_TESTS==="1";
const articleId=`BLOG-${randomUUID()}`,slug=`phase4-metrics-${randomUUID().slice(0,8)}`;
let db:typeof import("@/lib/db/prisma").prisma;
before(async()=>{
 if(!enabled)return;
 ({prisma:db}=await import("@/lib/db/prisma"));
 await db.article.create({data:{
   id:articleId,slug,title:"مقاله آزمایشی آمار فاز چهار",
   excerpt:"این مقاله جهت سنجش شمارش واقعی بازدید و پیمایش کاربر در دیتابیس آزمایشی ساخته شده است.",
   categoryKey:"product",content:{format:"sections-v1",sections:[{heading:"",paragraphs:["متن نمونه"],links:[]}]},
   status:"published",publishedAt:new Date(),
 }});
});
after(async()=>{
 if(!enabled||!db)return;
 await db.article.deleteMany({where:{id:articleId}});
 await db.$disconnect();
});
test("one visitor on the same article/day counts once despite repeated views", {skip:!enabled},async()=>{
 const {recordArticleView,updateArticleReading,recordArticleInternalClick,getArticleAnalytics}=await import("@/lib/blog/article-analytics");
 const first="0123456789abcdef0123456789abcdef01234567";
 const second="fedcba9876543210fedcba9876543210fedcba98";
 assert.equal(await recordArticleView(articleId,first,"https://google.com/search?q=anything","www.ravaaj.ir"),true);
 assert.equal(await recordArticleView(articleId,first,"https://google.com/search?q=anything","www.ravaaj.ir"),true);
 assert.equal(await db.articleAnalyticsVisit.count({where:{articleId}}),1);
 assert.equal(await recordArticleView(articleId,second,"https://ravaaj.ir/blog","www.ravaaj.ir"),true);
 assert.equal(await db.articleAnalyticsVisit.count({where:{articleId}}),2);
 assert.equal(await updateArticleReading(articleId,first,{seconds:1800,depth:100,completed:true}),true);
 const premature=await db.articleAnalyticsVisit.findFirstOrThrow({where:{articleId},orderBy:{firstSeenAt:"asc"}});
 assert.ok(premature.engagedSeconds<=7);
 assert.equal(premature.reachedEnd,false);
 await db.articleAnalyticsVisit.updateMany({where:{articleId,visitorHash:premature.visitorHash},data:{firstSeenAt:new Date(Date.now()-65_000)}});
 assert.equal(await updateArticleReading(articleId,first,{seconds:40,depth:95,completed:true}),true);
 assert.equal(await recordArticleInternalClick(articleId,first),true);
 const stats=await getArticleAnalytics({articleId});
 assert.ok(stats);
 assert.equal(stats.totalViews,2);
 assert.equal(stats.views24,2);
 assert.equal(stats.uniqueVisitors30,2);
 assert.equal(stats.reachedEnd30,1);
 assert.equal(stats.internalClicks30,1);
 assert.equal(stats.daily.reduce((n,d)=>n+d.views,0),2);
 assert.equal(stats.sources.find(s=>s.source==="search")?.views,1);
});
test("unpublished article cannot create analytics receipts", {skip:!enabled},async()=>{
 const {recordArticleView}=await import("@/lib/blog/article-analytics");
 await db.article.update({where:{id:articleId},data:{status:"paused"}});
 assert.equal(await recordArticleView(articleId,"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",undefined,"ravaaj.ir"),false);
 assert.equal(await db.articleAnalyticsVisit.count({where:{articleId}}),2);
});
