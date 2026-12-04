export type DirectoryListItem = {
  name: string;
  url: string;
};

export type DirectoryBreadcrumbItem = {
  name: string;
  url: string;
};

export type DirectoryEntityInput = {
  name: string;
  url: string;
  identifier?: string | null;
  description?: string | null;
  images?: readonly string[];
  category?: string | null;
  kind?: string | null;
};

/**
 * Ravaaj is a discovery directory, not the seller of the listed products.
 * Use a generic Thing until a real offer, review, or rating is available.
 * This avoids emitting invalid Google Product snippets or fabricated commerce data.
 */
export function createDirectoryEntity(input: DirectoryEntityInput) {
  const disambiguatingDescription = [input.category, input.kind]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" — ");
  const images = (input.images ?? []).filter((image) => Boolean(image?.trim()));

  return {
    "@type": "Thing" as const,
    "@id": `${input.url}#entity`,
    name: input.name,
    description: input.description?.trim() || undefined,
    url: input.url,
    identifier: input.identifier || undefined,
    image: images.length > 0 ? images : undefined,
    disambiguatingDescription: disambiguatingDescription || undefined,
  };
}

/**
 * ItemList entries describe directory entities, not purchasable Product offers.
 */
export function createDirectoryItemList(items: readonly DirectoryListItem[]) {
  return {
    "@type": "ItemList" as const,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      item: {
        "@type": "Thing" as const,
        "@id": `${item.url}#entity`,
        name: item.name,
        url: item.url,
      },
    })),
  };
}

/**
 * Google uses the containing page URL for the final breadcrumb when its item
 * property is omitted. Keep a visible name for every crumb and name the list.
 */
export function createBreadcrumbList(input: {
  id: string;
  name: string;
  items: readonly DirectoryBreadcrumbItem[];
}) {
  const lastIndex = input.items.length - 1;

  return {
    "@type": "BreadcrumbList" as const,
    "@id": input.id,
    name: input.name,
    itemListElement: input.items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.name,
      ...(index === lastIndex ? {} : { item: item.url }),
    })),
  };
}
