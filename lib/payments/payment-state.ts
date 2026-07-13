/**
 * Admin status edits are intentionally narrower than gateway transitions.
 * Success may only be produced by a verified gateway/manual-payment flow;
 * the generic admin action can fail an unfinished attempt or refund success.
 */
export function canAdminTransitionPaymentStatus(input: {
  from: string;
  to: string;
}) {
  if (input.from === input.to) return { ok: true as const, idempotent: true as const };
  if (["created", "pending_gateway"].includes(input.from) && input.to === "failed") {
    return { ok: true as const, idempotent: false as const };
  }
  if (input.from === "success" && input.to === "refunded") {
    return { ok: true as const, idempotent: false as const };
  }
  return {
    ok: false as const,
    reason: "این تغییر وضعیت پرداخت از مسیر عمومی ادمین مجاز نیست؛ موفقیت فقط باید توسط جریان تأیید پرداخت ثبت شود.",
  };
}
