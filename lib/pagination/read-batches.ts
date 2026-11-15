export async function readBatches<T extends { id: string; createdAt: Date }>(
  read: (after: Pick<T, "id" | "createdAt"> | undefined, limit: number) => Promise<T[]>,
  limit = 100,
): Promise<T[]> {
  const result: T[] = [];
  let after: Pick<T, "id" | "createdAt"> | undefined;
  for (;;) {
    const rows = await read(after, limit);
    if (!rows.length) return result;
    const last = rows.at(-1)!;
    if (after?.id === last.id) throw new Error("non-progressing-list-cursor");
    result.push(...rows);
    if (rows.length < limit) return result;
    after = { id: last.id, createdAt: last.createdAt };
  }
}
