import HamrahiListClient, { type Invitation } from "./HamrahiListClient";
import { dbListHamrahiPage } from "@/lib/data/campaigns";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function getInitialHamrahi(): Promise<{
  items: Invitation[];
  total: number;
  pages: number;
}> {
  try {
    const result = await dbListHamrahiPage({
      page: 1,
      limit: 8,
      sort: "suggested",
    });
    const allowedBadges = new Set([
      "همراهی فعال",
      "نزدیک هدف",
      "تازه",
      "زمان رو به پایان",
      "دارای دمو",
      "سازنده تاییدشده",
    ]);
    const items: Invitation[] = result.items.map((item) => ({
      ...item,
      badges: item.badges
        .map((badge) => (badge === "دعوت فعال" ? "همراهی فعال" : badge))
        .filter((badge) => allowedBadges.has(badge)) as Invitation["badges"],
    }));

    return {
      items,
      total: result.total,
      pages: result.pages,
    };
  } catch (error) {
    console.error("[hamrahi:page] initial server render failed", error);
    return { items: [], total: 0, pages: 1 };
  }
}

export default async function HamrahiPage() {
  const initial = await getInitialHamrahi();
  return (
    <HamrahiListClient
      initialItems={initial.items}
      initialTotal={initial.total}
      initialPages={initial.pages}
    />
  );
}
