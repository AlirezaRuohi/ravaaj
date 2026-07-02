// افزودن رکوردهای «لانچ بعدی» به AdminRecord بدون پاک‌کردن داده‌ی موجود (idempotent)
import { prisma } from "@/lib/db/prisma";
import { ravajTemplateDb } from "@/app/api/admin/_mock/ravaj-template-db";

async function main() {
  const launches = ravajTemplateDb.todayItems.filter((t) => t.id !== "TOD-1");
  let added = 0;
  for (const row of launches) {
    const existing = await prisma.adminRecord.findFirst({ where: { entity: "todayItems", recordId: row.id } });
    if (existing) {
      await prisma.adminRecord.update({ where: { id: existing.id }, data: { data: row as object, status: row.status } });
    } else {
      await prisma.adminRecord.create({ data: { entity: "todayItems", recordId: row.id, data: row as object, status: row.status } });
      added++;
    }
  }
  console.log(`✓ launches synced: ${launches.length} (new: ${added})`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
