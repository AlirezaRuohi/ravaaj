import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
export const dynamic = "force-dynamic";
export default async function PlusLayout({ children }: { children: ReactNode }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue/plus");
  return children;
}
