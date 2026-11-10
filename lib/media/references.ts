import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type JsonObject = Record<string, unknown>;

type ProductCandidate = {
  id: string;
  slug: string;
  coverImage: string | null;
  videoUrl: string | null;
  gallery: unknown;
  metadata: unknown;
};
type NeedCandidate = { id: string; slug: string; metadata: unknown };
type CampaignCandidate = { id: string; slug: string; metadata: unknown };

export type MediaReference = {
  entity: "product" | "need" | "campaign" | "user" | "article";
  id: string;
  slug?: string;
  field: string;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function containsUrl(value: unknown, url: string): boolean {
  if (typeof value === "string") return value.trim() === url;
  if (Array.isArray(value)) return value.some((item) => containsUrl(item, url));
  if (value && typeof value === "object") {
    return Object.values(value as JsonObject).some((item) => containsUrl(item, url));
  }
  return false;
}

function scrubUrl(value: unknown, url: string): unknown {
  if (typeof value === "string") return value.trim() === url ? undefined : value;
  if (Array.isArray(value)) {
    return value
      .map((item) => scrubUrl(item, url))
      .filter((item) => item !== undefined && item !== null);
  }
  if (value && typeof value === "object") {
    const next: JsonObject = {};
    for (const [key, item] of Object.entries(value as JsonObject)) {
      const scrubbed = scrubUrl(item, url);
      if (scrubbed !== undefined) next[key] = scrubbed;
    }
    return next;
  }
  return value;
}

async function candidateRows(url: string) {
  // JSONPath is passed as a bound parameter, so URLs cannot alter the query.
  // The @? operator can use the GIN indexes installed by the matching migration.
  const jsonPath = `$.** ? (@ == ${JSON.stringify(url)})`;
  const [products, needs, campaigns, campaignMedia, users] = await Promise.all([
    prisma.$queryRaw<ProductCandidate[]>(Prisma.sql`
      SELECT id, slug, "coverImage", "videoUrl", gallery, metadata
      FROM products
      WHERE "coverImage" = ${url}
         OR "videoUrl" = ${url}
         OR COALESCE(gallery, 'null'::jsonb) @? ${jsonPath}::jsonpath
         OR COALESCE(metadata, 'null'::jsonb) @? ${jsonPath}::jsonpath
    `),
    prisma.$queryRaw<NeedCandidate[]>(Prisma.sql`
      SELECT id, slug, metadata
      FROM needs
      WHERE COALESCE(metadata, 'null'::jsonb) @? ${jsonPath}::jsonpath
    `),
    prisma.$queryRaw<CampaignCandidate[]>(Prisma.sql`
      SELECT id, slug, metadata
      FROM campaigns
      WHERE COALESCE(metadata, 'null'::jsonb) @? ${jsonPath}::jsonpath
    `),
    prisma.campaignMedia.findMany({
      where: { OR: [{ url }, { posterUrl: url }] },
      select: {
        id: true,
        campaignId: true,
        url: true,
        posterUrl: true,
        campaign: { select: { slug: true } },
      },
    }),
    prisma.user.findMany({ where: { avatar: url }, select: { id: true } }),
  ]);
  return { products, needs, campaigns, campaignMedia, users };
}

export async function findMediaReferences(rawUrl: string): Promise<MediaReference[]> {
  const url = rawUrl.trim();
  if (!url) return [];
  const { products, needs, campaigns, campaignMedia, users } = await candidateRows(url);
  const refs: MediaReference[] = [];
  const articleMedia = await prisma.articleMedia.findMany({where:{url},select:{articleId:true,role:true,article:{select:{slug:true}}}});
  for(const m of articleMedia) refs.push({entity:"article",id:m.articleId,slug:m.article.slug,field:`media.${m.role}`});

  for (const product of products) {
    if (text(product.coverImage) === url) {
      refs.push({ entity: "product", id: product.id, slug: product.slug, field: "coverImage" });
    }
    if (text(product.videoUrl) === url) {
      refs.push({ entity: "product", id: product.id, slug: product.slug, field: "videoUrl" });
    }
    if (containsUrl(product.gallery, url)) {
      refs.push({ entity: "product", id: product.id, slug: product.slug, field: "gallery" });
    }
    if (containsUrl(product.metadata, url)) {
      refs.push({ entity: "product", id: product.id, slug: product.slug, field: "metadata" });
    }
  }
  for (const need of needs) {
    if (containsUrl(need.metadata, url)) {
      refs.push({ entity: "need", id: need.id, slug: need.slug, field: "metadata" });
    }
  }
  for (const campaign of campaigns) {
    if (containsUrl(campaign.metadata, url)) {
      refs.push({ entity: "campaign", id: campaign.id, slug: campaign.slug, field: "metadata" });
    }
  }
  for (const media of campaignMedia) {
    if (text(media.url) === url) {
      refs.push({ entity: "campaign", id: media.campaignId, slug: media.campaign.slug, field: `mediaItems.${media.id}.url` });
    }
    if (text(media.posterUrl) === url) {
      refs.push({ entity: "campaign", id: media.campaignId, slug: media.campaign.slug, field: `mediaItems.${media.id}.posterUrl` });
    }
  }
  for (const user of users) refs.push({ entity: "user", id: user.id, field: "avatar" });
  return refs;
}

export async function detachMediaReferences(rawUrl: string) {
  const url = rawUrl.trim();
  if (!url) return { detached: 0 };
  const articleMedia=await prisma.articleMedia.count({where:{url}});
  if(articleMedia)throw new Error("این تصویر در مقاله رواج استفاده می‌شود؛ ابتدا مرجع تصویر را از مقاله حذف کنید.");
  const { products, needs, campaigns, campaignMedia, users } = await candidateRows(url);
  const operations: Prisma.PrismaPromise<unknown>[] = [];

  for (const product of products) {
    const used =
      text(product.coverImage) === url ||
      text(product.videoUrl) === url ||
      containsUrl(product.gallery, url) ||
      containsUrl(product.metadata, url);
    if (!used) continue;
    operations.push(
      prisma.product.update({
        where: { id: product.id },
        data: {
          ...(text(product.coverImage) === url ? { coverImage: null } : {}),
          ...(text(product.videoUrl) === url ? { videoUrl: null } : {}),
          gallery: scrubUrl(product.gallery, url) as Prisma.InputJsonValue,
          metadata: scrubUrl(product.metadata, url) as Prisma.InputJsonValue,
        },
      }),
    );
  }
  for (const need of needs) {
    if (containsUrl(need.metadata, url)) {
      operations.push(
        prisma.need.update({
          where: { id: need.id },
          data: { metadata: scrubUrl(need.metadata, url) as Prisma.InputJsonValue },
        }),
      );
    }
  }
  for (const campaign of campaigns) {
    if (containsUrl(campaign.metadata, url)) {
      operations.push(
        prisma.campaign.update({
          where: { id: campaign.id },
          data: { metadata: scrubUrl(campaign.metadata, url) as Prisma.InputJsonValue },
        }),
      );
    }
  }
  for (const media of campaignMedia) {
    if (text(media.url) === url) {
      operations.push(prisma.campaignMedia.delete({ where: { id: media.id } }));
    } else if (text(media.posterUrl) === url) {
      operations.push(
        prisma.campaignMedia.update({ where: { id: media.id }, data: { posterUrl: null } }),
      );
    }
  }
  for (const user of users) {
    operations.push(prisma.user.update({ where: { id: user.id }, data: { avatar: null } }));
  }
  if (operations.length) await prisma.$transaction(operations);
  return { detached: operations.length };
}
