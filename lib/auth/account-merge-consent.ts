export type AccountMergeConsent = {
  confirmed: boolean;
  expectedSourceUserId: string | null;
};

export function hasExplicitAccountMergeConsent(consent: AccountMergeConsent | undefined, actualSourceUserId: string) {
  return consent?.confirmed === true &&
    typeof consent.expectedSourceUserId === "string" &&
    consent.expectedSourceUserId.length > 0 &&
    consent.expectedSourceUserId === actualSourceUserId;
}
