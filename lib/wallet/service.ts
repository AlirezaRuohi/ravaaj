/**
 * Public wallet facade.
 *
 * All balance/reservation mutations live in WalletLedgerService. Keeping this
 * facade preserves existing imports while making direct WalletAccount writes
 * outside the ledger module easy to detect in CI.
 */
export * from "@/lib/wallet/ledger-service";
