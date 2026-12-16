export const MAX_PUBLIC_SEARCH_QUERY_LENGTH = 120;

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function digitToAscii(digit: string) {
  const persianIndex = PERSIAN_DIGITS.indexOf(digit);
  if (persianIndex >= 0) return String(persianIndex);
  const arabicIndex = ARABIC_DIGITS.indexOf(digit);
  return arabicIndex >= 0 ? String(arabicIndex) : digit;
}

/**
 * Produces the same search-friendly shape used by PostgreSQL's
 * normalize_search_text() function. It intentionally collapses half-spaces,
 * Arabic/Persian character variants, punctuation and repeated whitespace.
 */
export function normalizePublicSearchText(value: unknown, limit = MAX_PUBLIC_SEARCH_QUERY_LENGTH): string {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/[إأٱآ]/g, "ا")
    .replace(/ئ/g, "ی")
    .replace(/[ًٌٍَُِّْٰٕٓٔ]/g, "")
    .replace(/[۰-۹٠-٩]/g, digitToAscii)
    .replace(/[\u200c\u200d\u2060\ufeff]/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

export function publicSearchTokens(value: unknown): string[] {
  return Array.from(
    new Set(
      normalizePublicSearchText(value)
        .split(" ")
        .map((token) => token.trim())
        .filter(Boolean),
    ),
  ).slice(0, 8);
}

/** Dice coefficient over character bigrams; useful as a small client-side
 * tie-breaker for spelling mistakes. PostgreSQL pg_trgm remains authoritative.
 */
export function searchTextSimilarity(leftValue: unknown, rightValue: unknown): number {
  const left = normalizePublicSearchText(leftValue);
  const right = normalizePublicSearchText(rightValue);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.length < 2 || right.length < 2) return left.includes(right) || right.includes(left) ? 0.75 : 0;

  const counts = new Map<string, number>();
  for (let index = 0; index < left.length - 1; index += 1) {
    const pair = left.slice(index, index + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }

  let overlap = 0;
  for (let index = 0; index < right.length - 1; index += 1) {
    const pair = right.slice(index, index + 2);
    const remaining = counts.get(pair) ?? 0;
    if (remaining > 0) {
      overlap += 1;
      counts.set(pair, remaining - 1);
    }
  }

  return (2 * overlap) / (left.length + right.length - 2);
}
