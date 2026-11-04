import { Suspense } from "react";
import CampaignSubmitForm from "@/components/creator/CampaignSubmitForm";

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ workspace?: string | string[] }>;
};

export default async function CreatorCampaignEditPage({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const rawWorkspace = Array.isArray(query.workspace) ? query.workspace[0] : query.workspace;
  const workspaceId = rawWorkspace?.trim() || "";
  const backQuery = new URLSearchParams({ view: "campaigns", manage: slug });
  if (workspaceId) backQuery.set("workspace", workspaceId);

  return (
    <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-3 pb-10 pt-4 text-slate-950 sm:px-5 md:px-6">
      <div className="mx-auto w-full max-w-[1280px]">
        <Suspense fallback={<div className="rounded-2xl border border-violet-100 bg-white p-6 text-sm font-bold text-violet-700">در حال بارگذاری فرم ویرایش همراهی…</div>}>
          <CampaignSubmitForm
            embedded
            editSlug={slug}
            backHref={`/me?${backQuery.toString()}`}
            successPrimaryHref="/me?view=campaigns"
            successPrimaryLabel="همراهی‌های من"
          />
        </Suspense>
      </div>
    </main>
  );
}
