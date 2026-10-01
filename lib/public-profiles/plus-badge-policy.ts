import { SubscriptionStatus } from "@prisma/client";
import { RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";

export type PublicPlusSubscriptionSnapshot = {
  planKey: string;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
};

export function isEffectivePlusSubscription(snapshot: PublicPlusSubscriptionSnapshot, now = new Date()) {
  return snapshot.planKey === RAWAG_PLUS_PLAN_KEY
    && (snapshot.status === SubscriptionStatus.active || snapshot.status === SubscriptionStatus.trialing)
    && snapshot.currentPeriodStart.getTime() <= now.getTime()
    && now.getTime() < snapshot.currentPeriodEnd.getTime();
}
