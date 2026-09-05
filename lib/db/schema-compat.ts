export function databaseErrorCodes(error: unknown) {
  if (!error || typeof error !== "object") return { code: "", databaseCode: "" };
  const value = error as { code?: unknown; errorCode?: unknown; meta?: { code?: unknown } };
  return { code: String(value.code ?? value.errorCode ?? ""), databaseCode: String(value.meta?.code ?? "") };
}

export function isDatabaseSchemaDriftError(error: unknown): boolean {
  const { code, databaseCode } = databaseErrorCodes(error);
  if (code === "P2021" || code === "P2022") return true;
  if (code === "P2010") return ["42P01", "42703", "42804", "42883"].includes(databaseCode);
  // Query text must not reclassify a known non-schema error.
  if (code) return false;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /(?:relation|table|column|type|function|operator)\s+[^\r\n]+\s+does not exist|unknown column|undefined column/i.test(message);
}
