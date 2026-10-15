import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";

export const PAYMENT_CONTROL_ENTITY = "rawag_phase71_payment_methods";
export const PAYMENT_CONTROL_ID = "global";
export const MANUAL_TTL_MS = 15 * 60 * 1000;

export type PaymentControl = {
  version: number;
  demoEnabled: boolean;
  manualEnabled: boolean;
  cardNumber: string;
  cardholder: string;
  bankName: string;
  testCodeHash: string | null;
  updatedAt: string | null;
};

const empty: PaymentControl = {
  version: 0, demoEnabled: false, manualEnabled: false,
  cardNumber: "", cardholder: "", bankName: "",
  testCodeHash: null, updatedAt: null,
};

export function normalizePaymentControl(input: unknown): PaymentControl {
  const row = input && typeof input === "object" && !Array.isArray(input)
    ? input as Record<string, unknown> : {};
  return {
    version: Number.isSafeInteger(row.version) && Number(row.version) >= 0 ? Number(row.version) : 0,
    demoEnabled: row.demoEnabled === true,
    manualEnabled: row.manualEnabled === true,
    cardNumber: typeof row.cardNumber === "string" ? row.cardNumber : "",
    cardholder: typeof row.cardholder === "string" ? row.cardholder : "",
    bankName: typeof row.bankName === "string" ? row.bankName : "",
    testCodeHash: typeof row.testCodeHash === "string" ? row.testCodeHash : null,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : null,
  };
}
export async function readPaymentControl() {
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: PAYMENT_CONTROL_ENTITY, recordId: PAYMENT_CONTROL_ID } },
    select: { data: true },
  });
  return normalizePaymentControl(row?.data);
}
export function publicPaymentMethods(config: PaymentControl) {
  return {
    manual: { enabled: process.env.RAWAG_PLUS_V2_MANUAL_PAYMENTS_ENABLED === "true" && config.manualEnabled && !!config.cardNumber && !!config.cardholder, durationSeconds: 900 },
    demo: { enabled: config.demoEnabled && Boolean(config.testCodeHash), requiresCode: true },
    zarinpal: { enabled: false, implemented: false },
    behpardakht: { enabled: false, implemented: false },
  };
}
export function makeTestHash(code: string) {
  if (code.length < 12 || code.length > 128) throw new Error("CODE_LENGTH");
  const salt = crypto.randomBytes(24).toString("hex");
  const result = crypto.scryptSync(code, salt, 64).toString("hex");
  return `scrypt:${salt}:${result}`;
}
export function testCodeMatches(stored: string | null, code: string): boolean {
  if (!stored || typeof code !== "string" || code.length < 12 || code.length > 128) return false;
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt" || !/^[0-9a-f]{48}$/.test(parts[1]) || !/^[0-9a-f]{128}$/.test(parts[2])) return false;
  const digest = crypto.scryptSync(code, parts[1], 64);
  return crypto.timingSafeEqual(digest, Buffer.from(parts[2], "hex"));
}
export function validCard(number: unknown): number is string {
  return typeof number === "string" && /^[0-9]{16}$/.test(number);
}
export function manualDeadline(start: Date) {
  return new Date(start.getTime() + MANUAL_TTL_MS);
}
export function manualReceiptAllowed(createdAt: Date, now: Date, status: string) {
  return status === "pending_gateway" && now.getTime() <= manualDeadline(createdAt).getTime();
}
export function maskCard(card: string) {
  return card.length === 16 ? `**** **** **** ${card.slice(-4)}` : "تنظیم نشده";
}
