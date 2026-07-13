import crypto from "crypto";

export type ExternalPaymentTarget = {
  method: string;
  reference: string;
  targetKind: "campaign" | "need";
  targetId: string;
};

/**
 * Canonicalize references entered by admins so whitespace, Persian digits and
 * harmless separators cannot create a second record for the same bank trace.
 */
export function normalizeExternalPaymentReference(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .trim()
    .toUpperCase()
    .replace(/[\s\-_/\\.]+/g, "");
}

export function externalPaymentFingerprint(input: ExternalPaymentTarget): string {
  const normalizedReference = normalizeExternalPaymentReference(input.reference);
  return crypto
    .createHash("sha256")
    .update([
      "rawag-external-payment-v1",
      input.method.trim().toLowerCase(),
      input.targetKind,
      input.targetId.trim(),
      normalizedReference,
    ].join("\u001f"))
    .digest("hex");
}
