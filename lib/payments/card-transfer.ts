import crypto from "node:crypto";
import type { CardTransferTopup } from "@prisma/client";

export const CARD_TRANSFER_WINDOW_MS = 15 * 60 * 1000;
export const CARD_TRANSFER_MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export function normalizeCardNumber(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const digits = input.replace(/[\s-]/g, "").replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  if (!/^\d{16}$/.test(digits) || /^([0-9])\1{15}$/.test(digits)) return null;
  let sum = 0;
  for (let index = 0; index < digits.length; index++) {
    const value = Number(digits[index]);
    const doubled = index % 2 === 0 ? value * 2 : value;
    sum += doubled > 9 ? doubled - 9 : doubled;
  }
  return sum % 10 === 0 ? digits : null;
}

export function validateCardTransferSettings(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => !["enabled", "cardNumber", "cardholderName", "bankName"].includes(key))) return null;
  if (typeof input.enabled !== "boolean" || typeof input.cardholderName !== "string" || typeof input.bankName !== "string") return null;
  const cardNumber = normalizeCardNumber(input.cardNumber);
  const cardholderName = input.cardholderName.trim();
  const bankName = input.bankName.trim();
  if (cardholderName.length < 3 || cardholderName.length > 100 || bankName.length < 2 || bankName.length > 80 || !cardNumber) return null;
  if (/[<>\u0000-\u001f]/.test(cardholderName + bankName)) return null;
  return { enabled: input.enabled, cardNumber, cardholderName, bankName };
}

export function validReceiptContent(bytes: Buffer): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  if (bytes.length < 12 || bytes.length > CARD_TRANSFER_MAX_RECEIPT_BYTES) return null;
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  return null;
}

export function cardTransferStatus(record: Pick<CardTransferTopup, "status" | "expiresAt">, now = new Date()) {
  return record.status === "awaiting_receipt" && record.expiresAt <= now ? "expired" : record.status;
}

export function cardTransferReceiptHash(bytes: Buffer) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

export function cardTransferAttemptKey(token: string) {
  return "wallet-card-transfer:" + crypto.createHash("sha256").update(token).digest("hex");
}
