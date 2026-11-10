import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { classifyArticleReferrer, hashVisitorToken, utcArticleDay } from "@/lib/blog/article-analytics-policy";
import { isArticlePublic } from "@/lib/blog/article-workflow";

export async function recordArticleView(articleId:string,token:string,referrer:string|undefined,siteHost:string,now=new Date()){
  const article=await prisma.article.findUnique({where:{id:articleId},select:{id:true,status:true,scheduledAt:true}});
  if(!article || !isArticlePublic(article,now))return false;
  const source=classifyArticleReferrer(referrer,siteHost);
  await prisma.articleAnalyticsVisit.createMany({
    data:[{articleId,visitorHash:hashVisitorToken(token),day:utcArticleDay(now),firstSeenAt:now,referrerSource:source.source,referrerHost:source.host}],
    skipDuplicates:true,
  });
  return true;
}
export async function updateArticleReading(articleId:string,token:string,input:{seconds:number;depth:number;completed:boolean},now=new Date()){
  const key={articleId_visitorHash_day:{articleId,visitorHash:hashVisitorToken(token),day:utcArticleDay(now)}};
  const prior=await prisma.articleAnalyticsVisit.findUnique({where:key,select:{engagedSeconds:true,maxScrollDepth:true,reachedEnd:true,firstSeenAt:true}});
  if(!prior)return false;
  // Browser-reported engagement can never exceed real wall-clock time since the accepted view.
  // The tracker starts after five visible seconds, hence the small allowance.
  const elapsed=Math.max(0,Math.floor((now.getTime()-prior.firstSeenAt.getTime())/1000))+5;
  const seconds=Math.max(prior.engagedSeconds,Math.min(1800,input.seconds,elapsed));
  const depth=Math.max(prior.maxScrollDepth,Math.min(100,input.depth));
  await prisma.articleAnalyticsVisit.update({
    where:key,
    data:{engagedSeconds:seconds,maxScrollDepth:depth,reachedEnd:prior.reachedEnd || (input.completed && depth>=90 && seconds>=15)},
  });
  return true;
}
export async function recordArticleInternalClick(articleId:string,token:string,now=new Date()){
  const changed=await prisma.articleAnalyticsVisit.updateMany({
    where:{articleId,visitorHash:hashVisitorToken(token),day:utcArticleDay(now),internalClicks:{lt:10}},
    data:{internalClicks:{increment:1}},
  });
  return changed.count>0;
}

type AnalyticsFilter={articleId?:string;now?:Date};
const utcDaysBefore=(d:Date,count:number)=>new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-count+1));
export async function getArticleAnalytics(filter:AnalyticsFilter={}){
  const now=filter.now??new Date();
  const since24=new Date(now.getTime()-86_400_000);
  const since7=new Date(now.getTime()-7*86_400_000);
  const since30=utcDaysBefore(now,30); // Thirty UTC calendar days, matching chart rows.
  const where=filter.articleId?{articleId:filter.articleId}:{};
  const selectedArticle=filter.articleId
    ? await prisma.article.findUnique({where:{id:filter.articleId},select:{id:true,title:true,slug:true}})
    : null;
  if(filter.articleId && !selectedArticle)return null;
  const where30={...where,firstSeenAt:{gte:since30}};
  const [total,views24,views7,views30,unique,readEnd,engagement,sources,referrals,days,top]=await Promise.all([
    prisma.articleAnalyticsVisit.count({where}),
    prisma.articleAnalyticsVisit.count({where:{...where,firstSeenAt:{gte:since24}}}),
    prisma.articleAnalyticsVisit.count({where:{...where,firstSeenAt:{gte:since7}}}),
    prisma.articleAnalyticsVisit.count({where:where30}),
    filter.articleId
      ? prisma.$queryRaw<Array<{total:bigint}>>(Prisma.sql`SELECT COUNT(DISTINCT "visitorHash") AS total FROM "article_analytics_visits" WHERE "articleId" = ${filter.articleId} AND "firstSeenAt" >= ${since30}`)
      : prisma.$queryRaw<Array<{total:bigint}>>(Prisma.sql`SELECT COUNT(DISTINCT "visitorHash") AS total FROM "article_analytics_visits" WHERE "firstSeenAt" >= ${since30}`),
    prisma.articleAnalyticsVisit.count({where:{...where30,reachedEnd:true}}),
    prisma.articleAnalyticsVisit.aggregate({where:where30,_avg:{engagedSeconds:true,maxScrollDepth:true},_sum:{internalClicks:true}}),
    prisma.articleAnalyticsVisit.groupBy({by:["referrerSource"],where:where30,_count:{_all:true}}),
    prisma.articleAnalyticsVisit.groupBy({by:["referrerHost"],where:{...where30,referrerHost:{not:""}},_count:{_all:true}}),
    prisma.articleAnalyticsVisit.groupBy({by:["day"],where:{...where,day:{gte:since30}},_count:{_all:true}}),
    prisma.articleAnalyticsVisit.groupBy({by:["articleId"],where:{firstSeenAt:{gte:since30}},_count:{_all:true}}),
  ]);
  const dailyMap=new Map(days.map(d=>[d.day.toISOString().slice(0,10),d._count._all]));
  const daily=Array.from({length:30},(_,i)=>{
    const day=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()-29+i)).toISOString().slice(0,10);
    return {day,views:dailyMap.get(day)??0};
  });
  const ranked=top.sort((a,b)=>b._count._all-a._count._all).slice(0,10);
  const articleIds=ranked.map(x=>x.articleId);
  const names=articleIds.length?await prisma.article.findMany({where:{id:{in:articleIds}},select:{id:true,title:true,slug:true}}):[];
  const byId=new Map(names.map(x=>[x.id,x]));
  return {
    selectedArticle,
    totalViews:total,views24,views7,views30,
    uniqueVisitors30:Number(unique[0]?.total??0),
    completionRate30:views30?Math.round(100*readEnd/views30):0,
    reachedEnd30:readEnd,
    averageReadSeconds30:Math.round(engagement._avg.engagedSeconds??0),
    averageScrollDepth30:Math.round(engagement._avg.maxScrollDepth??0),
    internalClicks30:engagement._sum.internalClicks??0,
    daily,
    sources:sources.map(x=>({source:x.referrerSource,views:x._count._all})).sort((a,b)=>b.views-a.views),
    referrers:referrals.map(x=>({host:x.referrerHost,views:x._count._all})).sort((a,b)=>b.views-a.views).slice(0,12),
    topArticles:ranked.map(x=>({...byId.get(x.articleId),id:x.articleId,views:x._count._all})),
    generatedAt:now.toISOString(),
  };
}
