/** A rejected product can only be removed by its owner; it cannot be edited or resubmitted. */
export function isOwnerProductLocked(status: string): boolean {
  return status === "rejected";
}

export const MIN_PRODUCT_REJECTION_REASON_LENGTH = 12;
export const MAX_PRODUCT_REJECTION_REASON_LENGTH = 1000;

export function normalizeProductRejectionReason(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const reason = value.trim();
  if (reason.length < MIN_PRODUCT_REJECTION_REASON_LENGTH || reason.length > MAX_PRODUCT_REJECTION_REASON_LENGTH) return null;
  return reason;
}
