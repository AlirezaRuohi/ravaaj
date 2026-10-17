import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import PlusV2AddonStoreClient from "./PlusV2AddonStoreClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "فروشگاه خدمات افزوده رواج پلاس", robots: { index: false, follow: false } };
export default async function AddonsPage({ searchParams }: { searchParams: Promise<{ workspaceId?: string; code?: string; productId?: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/plus/addons");
  const spaces = await listUserWorkspaces(userId);
  const params = await searchParams;
  const selected = spaces.find(x => x.id === params.workspaceId) ?? spaces[0];
  if (!selected) return <main dir="rtl" className="mx-auto max-w-3xl p-7">فضای کاری وجود ندارد.</main>;
  return <PlusV2AddonStoreClient workspaceId={selected.id} workspaceName={selected.displayName} initialCode={params.code} initialProductId={params.productId} />;
}
