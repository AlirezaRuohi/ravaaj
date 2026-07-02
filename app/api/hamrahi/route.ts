import { NextResponse } from "next/server";
import { dbListHamrahi } from "@/lib/data/campaigns";
import { getEntityStatesForSlugs } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await dbListHamrahi();
  const userId = await getSessionUserId();

  if (!userId) {
    return NextResponse.json({ items, loggedIn: false });
  }

  // وضعیت تعامل کاربر را همین‌جا ضمیمه می‌کنیم تا کارت‌ها از اولین رندر «همراه شدی» را نشان دهند
  const states = await getEntityStatesForSlugs(userId, "campaign", items.map((i) => i.slug));
  const withState = items.map((i) => ({ ...i, interaction: states[i.slug], loggedIn: true }));
  return NextResponse.json({ items: withState, loggedIn: true });
}
