import assert from "node:assert/strict";
import test from "node:test";
import { articlePublicWhere, isArticlePublic, needsPublishingPrivilege, transitionArticleStatus } from "@/lib/blog/article-workflow";

test("review and publication are two distinct steps",()=>{
 assert.equal(transitionArticleStatus("draft",{action:"submit_review"}).status,"in_review");
 assert.equal(transitionArticleStatus("in_review",{action:"approve"}).status,"approved");
 assert.equal(transitionArticleStatus("approved",{action:"publish"}).status,"published");
 assert.throws(()=>transitionArticleStatus("draft",{action:"publish"}),/مجاز نیست/);
 assert.equal(needsPublishingPrivilege("approve"),true);
 assert.equal(needsPublishingPrivilege("submit_review"),false);
});
test("scheduled articles publish at the exact due timestamp without depending on cron",()=>{
 const now=new Date("2026-11-06T12:00:00Z");
 const schedule=transitionArticleStatus("approved",{action:"schedule",scheduledAt:"2026-11-06T12:02:00.000Z"},now);
 assert.equal(schedule.status,"scheduled");
 assert.equal(isArticlePublic({status:schedule.status,scheduledAt:schedule.scheduledAt},now),false);
 assert.equal(isArticlePublic({status:schedule.status,scheduledAt:schedule.scheduledAt},new Date("2026-11-06T12:02:00.001Z")),true);
 assert.deepEqual(articlePublicWhere(now).OR.map(x=>x.status),["published","scheduled"]);
 assert.throws(()=>transitionArticleStatus("approved",{action:"schedule",scheduledAt:"2026-11-06T11:59:00Z"},now));
});
test("pause, reject, withdraw, reschedule, and invalid transitions behave safely",()=>{
 assert.equal(transitionArticleStatus("published",{action:"pause"}).status,"paused");
 assert.equal(transitionArticleStatus("in_review",{action:"reject"}).status,"draft");
 assert.equal(transitionArticleStatus("scheduled",{action:"withdraw"}).status,"draft");
 assert.equal(transitionArticleStatus("scheduled",{action:"schedule",scheduledAt:new Date(Date.now()+900_000).toISOString()}).status,"scheduled");
 assert.throws(()=>transitionArticleStatus("removed",{action:"publish"}));
 assert.throws(()=>transitionArticleStatus("in_review",{action:"schedule",scheduledAt:new Date(Date.now()+900_000).toISOString()}));
});
