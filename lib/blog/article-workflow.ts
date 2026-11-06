export const ARTICLE_STATUSES = ["draft", "in_review", "approved", "scheduled", "published", "paused", "removed"] as const;
export type ArticleStatus = (typeof ARTICLE_STATUSES)[number];
export const ARTICLE_ACTIONS = ["submit_review", "approve", "reject", "withdraw", "schedule", "publish", "pause"] as const;
export type ArticleAction = (typeof ARTICLE_ACTIONS)[number];
export const PUBLICATION_ACTIONS: ReadonlySet<ArticleAction> = new Set(["approve","reject","schedule","publish","pause"]);

const transitions: Record<ArticleAction, readonly ArticleStatus[]> = {
  submit_review: ["draft", "paused"],
  approve: ["in_review"],
  reject: ["in_review"],
  withdraw: ["in_review", "approved", "scheduled"],
  schedule: ["approved", "scheduled"],
  publish: ["approved", "scheduled", "paused"],
  pause: ["published", "scheduled"],
};

export type WorkflowInput = {
  action: ArticleAction;
  scheduledAt?: string | null;
  reason?: string;
};
export function transitionArticleStatus(current: ArticleStatus, input: WorkflowInput, now = new Date()) {
  if (!transitions[input.action].includes(current))
    throw new Error("این انتقال وضعیت برای مقاله مجاز نیست.");
  let next: ArticleStatus;
  switch (input.action) {
    case "submit_review": next="in_review"; break;
    case "approve": next="approved"; break;
    case "reject": case "withdraw": next="draft"; break;
    case "schedule": next="scheduled"; break;
    case "publish": next="published"; break;
    case "pause": next="paused"; break;
  }
  let scheduledAt: Date | null = null;
  if (next === "scheduled") {
    if (!input.scheduledAt || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(input.scheduledAt))
      throw new Error("تاریخ زمان‌بندی مقاله معتبر نیست.");
    const date = new Date(input.scheduledAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() < now.getTime()+60_000 || date.getTime() > now.getTime()+366*86_400_000)
      throw new Error("زمان انتشار باید در آینده و حداکثر یک سال بعد باشد.");
    scheduledAt=date;
  }
  return { status: next, scheduledAt };
}

export function isArticlePublic(row:{ status:string; scheduledAt:Date|null }, now=new Date()) {
  return row.status === "published" || (row.status === "scheduled" && row.scheduledAt !== null && row.scheduledAt <= now);
}
export function articlePublicWhere(now=new Date()) {
  return {OR:[{status:"published"},{status:"scheduled",scheduledAt:{lte:now}}]};
}
export function effectivePublishedAt(row:{publishedAt:Date|null;scheduledAt:Date|null;createdAt:Date}) {
  return row.publishedAt ?? row.scheduledAt ?? row.createdAt;
}
export function needsPublishingPrivilege(action: ArticleAction):boolean {
  return PUBLICATION_ACTIONS.has(action);
}
