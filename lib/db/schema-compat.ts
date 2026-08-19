export function isDatabaseSchemaDriftError(error: unknown): boolean {
  const prismaCode = error && typeof error === "object" && "code" in error
    ? String((error as { code?: unknown }).code ?? "")
    : "";
  const databaseCode = error && typeof error === "object" && "meta" in error
    ? String(((error as { meta?: { code?: unknown } }).meta?.code) ?? "")
    : "";
  if (prismaCode === "P2021" || prismaCode === "P2022") return true;
  if (prismaCode === "P2010" && ["42P01", "42703", "42804", "42883"].includes(databaseCode)) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /does not exist|unknown column|undefined column|relation .* does not exist|column .* does not exist/i.test(message);
}
