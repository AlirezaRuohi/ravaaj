export type AdminCommentLocation = {
  entityType?: unknown;
  entitySlug?: unknown;
  entityId?: unknown;
  id?: unknown;
};

export function adminCommentDestination(record: AdminCommentLocation) {
  const rawType = String(record.entityType ?? "").trim().toLowerCase();
  const type = ["products", "product"].includes(rawType) ? "product"
    : ["campaign", "campaigns", "hamrahi"].includes(rawType) ? "campaign"
      : ["need", "needs", "idea", "ideas"].includes(rawType) ? "need" : "";
  const label = type === "product" ? "محصول" : type === "campaign" ? "همراهی" : type === "need" ? "نیاز" : "مقصد";
  const route = type === "product" ? "products" : type === "campaign" ? "hamrahi" : type === "need" ? "needs" : "";
  const adminRoute = type === "product" ? "products" : type === "campaign" ? "campaigns" : type === "need" ? "needs" : "";
  const slug = String(record.entitySlug ?? "").trim();
  const id = String(record.entityId ?? "").trim();
  const discussionId = String(record.id ?? "").trim();
  if (route && slug) {
    const base = `/${route}/${encodeURIComponent(slug)}`;
    const deepLink = discussionId ? `?discussion=${encodeURIComponent(discussionId)}#discussion-${encodeURIComponent(discussionId)}` : "";
    return { href: base + deepLink, label, isPublic: true };
  }
  if (adminRoute && id) return { href: `/admin/${adminRoute}/${encodeURIComponent(id)}`, label, isPublic: false };
  return { href: null, label, isPublic: false };
}
