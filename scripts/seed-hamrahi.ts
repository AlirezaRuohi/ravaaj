// افزودن کمپین‌های همراهی جدید به DB بدون پاک‌کردن داده‌ی موجود (idempotent)
import { prisma } from "@/lib/db/prisma";
import { hamrahiItems } from "@/lib/ravaj-hamrahi";

async function main() {
  let added = 0;
  for (const h of hamrahiItems) {
    const existing = await prisma.campaign.findUnique({ where: { slug: h.slug } });
    const data = {
      slug: h.slug,
      title: h.title,
      summary: h.subtitle,
      description: h.description,
      type: "hamrahi",
      status: "published" as const,
      targetAmount: h.goal,
      currentAmount: h.collected,
      supporterCount: h.companions,
      publishedAt: new Date(h.createdAt),
      metadata: { ...h, _kind: "hamrahi" } as object,
    };
    if (existing) {
      await prisma.campaign.update({ where: { slug: h.slug }, data });
    } else {
      await prisma.campaign.create({ data });
      added++;
    }
  }
  console.log(`✓ hamrahi synced: ${hamrahiItems.length} (new: ${added})`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
