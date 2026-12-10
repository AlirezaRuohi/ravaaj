type PublicLink = { href: string; label?: string; cta?: string };

/** Only emit links to currently public editorial records, not archived slugs. */
export function resolvePublicLaunchLinks<T extends PublicLink>(items: readonly T[], slugs: readonly string[], keepStages = false): T[] {
  const publicSlugs = new Set(slugs);
  return items.flatMap(item => {
    if (!item.href.startsWith("/blog/") || publicSlugs.has(item.href.slice(6))) return [item];
    if (!keepStages) return [];
    return [{ ...item, href: "/blog", cta: "راهنماهای مجله رواج" }];
  });
}

export const LEGACY_PUBLIC_ARTICLE_REPLACEMENTS: Readonly<Record<string, string>> = {
  "find-first-100-users": "get-first-100-users",
};
export function legacyPublicArticleReplacement(slug: string): string | undefined {
  return Object.hasOwn(LEGACY_PUBLIC_ARTICLE_REPLACEMENTS, slug) ? LEGACY_PUBLIC_ARTICLE_REPLACEMENTS[slug] : undefined;
}
