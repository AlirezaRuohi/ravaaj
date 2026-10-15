export type PlusV2SubscriptionView = {
  status: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  accessSource: string;
  sourcePayment: {
    status: string;
    providerVerified: boolean;
    verifiedAt: string | null;
    refundedAt: string | null;
    amount: number;
    currency: string;
  } | null;
};

export function describePlusV2Subscription(sub: PlusV2SubscriptionView, now = new Date()) {
  const endsAt = new Date(sub.currentPeriodEnd).getTime();
  const startsAt = new Date(sub.currentPeriodStart).getTime();
  const validPeriod = Number.isFinite(startsAt) && Number.isFinite(endsAt) && endsAt > startsAt;
  const inPeriod = validPeriod && startsAt <= now.getTime() && now.getTime() < endsAt;
  const statusLabel = sub.status === "active" ? (inPeriod ? "فعال" : "خارج از بازه فعال")
    : sub.status === "trialing" ? (inPeriod ? "آزمایشی" : "خارج از بازه آزمایشی")
    : sub.status === "canceled" ? "لغوشده"
    : sub.status === "expired" ? "پایان‌یافته" : "در انتظار بررسی";
  const canRequestCancellation = inPeriod
    && (sub.status === "active" || sub.status === "trialing") && !sub.cancelAtPeriodEnd;
  const cancellationLabel = sub.cancelAtPeriodEnd ? "لغو در پایان دوره ثبت شده است"
    : canRequestCancellation ? "درخواست لغو در پایان دوره" : "درخواست لغو در دسترس نیست";
  const payment = sub.sourcePayment;
  const hasRecordedVerifiedPayment = sub.accessSource === "paid" && payment?.providerVerified === true && payment.status === "success"
    && Boolean(payment.verifiedAt) && !payment.refundedAt;
  const paymentLabel = !payment ? "بدون سابقه پرداخت متصل"
    : payment.refundedAt || payment.status === "refunded" ? "بازپرداخت ثبت شده"
    : hasRecordedVerifiedPayment ? "پرداخت ثبت و تأیید شده"
    : payment.status === "failed" ? "پرداخت ناموفق"
    : "در انتظار بررسی پرداخت";
  return { statusLabel, canRequestCancellation, cancellationLabel, paymentLabel };
}
