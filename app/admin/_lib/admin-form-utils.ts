export type AdminGalleryItem = {
  src: string;
  alt?: string;
  title?: string;
  type?: string;
};

export function parseAdminMediaUrls(input: string) {
  return input
    .split(/[\n,]+/)
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ""))
    .filter(Boolean);
}

export function appendAdminGalleryUrls<T extends AdminGalleryItem>(
  current: T[],
  urls: string[],
  fallbackTitle: string,
): AdminGalleryItem[] {
  const seen = new Set<string>();
  const next: AdminGalleryItem[] = [];
  for (const item of current) {
    const src = item.src.trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    next.push({ ...item, src });
  }
  for (const src of urls) {
    if (seen.has(src)) continue;
    seen.add(src);
    next.push({ src, title: fallbackTitle, alt: fallbackTitle, type: "image" });
  }
  return next;
}

export function toAdminLocalDateTime(iso?: string) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function adminLocalDateTimeToIso(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}
