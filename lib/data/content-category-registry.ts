import { prisma } from "@/lib/db/prisma";
import {
  defaultManagedContentCategories,
  normalizeCategoryScopes,
  type ManagedContentCategory,
} from "@/lib/content-category-registry";

const ENTITY = "content_categories";

type StoredCategory = Partial<ManagedContentCategory> & Record<string, unknown>;

function fromStored(record: { recordId: string; data: unknown; status: string | null }): ManagedContentCategory | null {
  const data = (record.data && typeof record.data === "object" ? record.data : {}) as StoredCategory;
  const title = typeof data.title === "string" ? data.title.trim().slice(0, 100) : "";
  if (!title) return null;
  const scopes = normalizeCategoryScopes(data.scopes);
  const sortOrder = Number.isFinite(Number(data.sortOrder)) ? Math.max(0, Math.min(100_000, Number(data.sortOrder))) : 0;
  return {
    id: record.recordId,
    title,
    description: typeof data.description === "string" ? data.description.trim().slice(0, 500) : "",
    image: typeof data.image === "string" && data.image.trim() ? data.image.trim().slice(0, 500) : null,
    scopes,
    active: record.status !== "inactive" && data.active !== false,
    sortOrder,
  };
}

export async function readManagedContentCategories(options?: { includeInactive?: boolean }) {
  const defaults = defaultManagedContentCategories();
  try {
    const records = await prisma.adminRecord.findMany({
      where: { entity: ENTITY },
      orderBy: [{ updatedAt: "asc" }],
      select: { recordId: true, data: true, status: true },
    });

    if (!records.length) {
      return options?.includeInactive ? defaults : defaults.filter((category) => category.active);
    }

    const overrides = new Map(records.map((record) => [record.recordId, fromStored(record)]));
    const merged = defaults.map((category) => overrides.get(category.id) ?? category).filter(Boolean) as ManagedContentCategory[];
    const defaultIds = new Set(defaults.map((category) => category.id));
    for (const record of records) {
      if (defaultIds.has(record.recordId)) continue;
      const parsed = fromStored(record);
      if (parsed) merged.push(parsed);
    }

    return merged
      .filter((category) => options?.includeInactive || category.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "fa"));
  } catch {
    return options?.includeInactive ? defaults : defaults.filter((category) => category.active);
  }
}

export const CONTENT_CATEGORY_ENTITY = ENTITY;
