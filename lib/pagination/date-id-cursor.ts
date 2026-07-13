export type DateIdCursor = { createdAt: Date; id: string };

export function encodeDateIdCursor(value: { createdAt: Date; id: string }) {
  return Buffer.from(JSON.stringify({ createdAt: value.createdAt.toISOString(), id: value.id }), "utf8").toString("base64url");
}

export function decodeDateIdCursor(value: string | null | undefined): DateIdCursor | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { createdAt?: unknown; id?: unknown };
    const createdAt = new Date(String(parsed.createdAt ?? ""));
    const id = String(parsed.id ?? "").trim();
    if (!id || Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

export function descDateIdWhere(cursor: DateIdCursor) {
  // Prisma expects a mutable `WhereInput[]` for OR. `as const` made this
  // tuple readonly, which broke every model that spreads this shared cursor.
  return {
    OR: [
      { createdAt: { lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { lt: cursor.id } },
    ],
  };
}

export function ascDateIdWhere(cursor: DateIdCursor) {
  return {
    OR: [
      { createdAt: { gt: cursor.createdAt } },
      { createdAt: cursor.createdAt, id: { gt: cursor.id } },
    ],
  };
}
