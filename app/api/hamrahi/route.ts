import { NextResponse } from "next/server";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { getEntityStatesForSlugs } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const result = await dbListHamrahiPage({
    page: Number(params.get("page")) || 1,
    limit: Number(params.get("limit")) || 12,
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    stage: params.get("stage") ?? "",
    gift: params.get("gift") ?? "",
    quick: (params.get("quick") || "all") as never,
    sort: (params.get("sort") || "suggested") as never,
  });
  const userId = await getSessionUserId();

  if (!userId) {
    return NextResponse.json({ ...result, loggedIn: false });
  }

  // وضعیت تعامل کاربر را همین‌جا ضمیمه می‌کنیم تا کارت‌ها از اولین رندر «همراه شدی» را نشان دهند
  const states = await getEntityStatesForSlugs(userId, "campaign", result.items.map((i) => i.slug));
  const withState = result.items.map((i) => ({ ...i, interaction: states[i.slug], loggedIn: true }));
  return NextResponse.json({ ...result, items: withState, loggedIn: true });
}
