import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import GrowthServicesClient from "./GrowthServicesClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "خدمات رشد رواج پلاس", robots: { index: false, follow: false } };

export default async function GrowthServicesPage({ searchParams }: {
  searchParams: Promise<{ workspaceId?: string; kind?: string; productId?: string }>;
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/plus/growth");
  const rows = await listUserWorkspaces(userId);
  const workspaces = rows.filter(x => canManageWorkspaceContent(x.role))
    .map(x => ({ id: x.id, displayName: x.displayName }));
  const params = await searchParams;
  const initialWorkspaceId = workspaces.some(x => x.id === params.workspaceId)
    ? params.workspaceId! : workspaces[0]?.id;
  if (!initialWorkspaceId) return <main dir="rtl" className="mx-auto max-w-3xl p-7">
    <h1 className="text-2xl font-black">خدمات رشد</h1>
    <p className="mt-4 text-sm leading-8">فضای کاری قابل مدیریت در این حساب وجود ندارد.</p>
  </main>;
  return <GrowthServicesClient workspaces={workspaces} initialWorkspaceId={initialWorkspaceId}
    initialKind={params.kind === "boost" || params.kind === "linkedin" || params.kind === "article" || params.kind === "followers" || params.kind === "consultation" ? params.kind : undefined}
    initialProductId={params.productId} />;
}
