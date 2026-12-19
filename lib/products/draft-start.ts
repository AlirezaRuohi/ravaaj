export function shouldBlockNewProductWithoutDraftChoice(input: {
  draftSlug?: unknown;
  existingDraftCount: number;
  draftStartConfirmed?: unknown;
}) {
  const continuingDraft = typeof input.draftSlug === "string" && input.draftSlug.trim().length > 0;
  const hasExistingDrafts = Number.isFinite(input.existingDraftCount) && input.existingDraftCount > 0;
  return !continuingDraft && hasExistingDrafts && input.draftStartConfirmed !== true;
}
