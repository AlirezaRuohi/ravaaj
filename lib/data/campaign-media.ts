import type { Prisma } from "@prisma/client";

export type CampaignMediaSyncInput = {
  id?: string | null;
  type: "image" | "video";
  role?: "cover" | "intro_video" | "gallery" | "update";
  url: string;
  posterUrl?: string | null;
  title?: string | null;
  alt?: string | null;
  sortOrder: number;
};

export async function syncCampaignMedia(
  tx: Prisma.TransactionClient,
  campaignId: string,
  media: CampaignMediaSyncInput[],
) {
  const existing = await tx.campaignMedia.findMany({ where: { campaignId } });
  const byId = new Map(existing.map((row) => [row.id, row] as const));
  const byUrl = new Map(existing.map((row) => [row.url, row] as const));
  const retained = new Set<string>();

  for (const item of media) {
    const current = (item.id ? byId.get(item.id) : undefined) ?? byUrl.get(item.url);
    if (current) {
      retained.add(current.id);
      await tx.campaignMedia.update({
        where: { id: current.id },
        data: {
          type: item.type,
          role: item.role ?? "gallery",
          url: item.url,
          posterUrl: item.posterUrl ?? null,
          title: item.title ?? null,
          alt: item.alt ?? null,
          sortOrder: item.sortOrder,
        },
      });
      continue;
    }
    const created = await tx.campaignMedia.create({
      data: {
        campaignId,
        type: item.type,
        role: item.role ?? "gallery",
        url: item.url,
        posterUrl: item.posterUrl ?? null,
        title: item.title ?? null,
        alt: item.alt ?? null,
        sortOrder: item.sortOrder,
      },
    });
    retained.add(created.id);
  }

  await tx.campaignMedia.deleteMany({
    where: { campaignId, ...(retained.size ? { id: { notIn: [...retained] } } : {}) },
  });
}
