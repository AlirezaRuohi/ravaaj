import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";

export type CreatorSettlementAccount = {
  iban: string;
  status: string;
  verified: boolean;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function creatorSettlementAccount(metadata: unknown): CreatorSettlementAccount {
  const record = asRecord(metadata);
  const iban = normalizeIranIban(record.settlementIban);
  const status = String(record.settlementIbanStatus ?? (iban ? "pending" : "missing"))
    .trim()
    .toLowerCase();
  return {
    iban,
    status,
    verified: status === "verified" && isValidIranIban(iban),
  };
}

export function isCreatorSettlementVerified(metadata: unknown): boolean {
  return creatorSettlementAccount(metadata).verified;
}
