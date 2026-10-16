export function csvCell(value: unknown): string {
  const raw = String(value ?? "");
  const leading = /^[\s\uFEFF\u200B\u200C\u200D\u200E\u200F\u2060\u202A-\u202E]*[=+\-@]/u;
  const startsWithControl = /^[\t\r\n]/u.test(raw);
  const protectedText = typeof value === "string" && (leading.test(raw) || startsWithControl) ? "'" + raw : raw;
  return '"' + protectedText.replace(/"/g, '""') + '"';
}
