import Link from "next/link";
import { Settings2, UserRound } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import { canManageWorkspaceMembers } from "@/lib/workspaces/types";
import PublicTeamManager from "@/components/workspaces/PublicTeamManager";
import WorkspaceAccessManager from "@/components/workspaces/WorkspaceAccessManager";
import WorkspaceIdentityEditor from "@/components/identity/WorkspaceIdentityEditor";
import OwnershipTransferPanel from "@/components/identity/OwnershipTransferPanel";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import PublicProfileEditorClient from "../public-profile/PublicProfileEditorClient";

export const metadata = { title: "هویت و نمایش عمومی | رواج" };
export const dynamic = "force-dynamic";

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function WorkspaceManagementPage({ searchParams }: Props) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/workspaces");

  const params = (await searchParams) ?? {};
  const requestedWorkspace = first(params.workspace);

  // Backward compatibility for previously shared dashboard links. There is one
  // canonical destination so this can never bounce between legacy views.
  if (first(params.view) === "members") {
    const workspacePart = requestedWorkspace
      ? `&workspace=${encodeURIComponent(requestedWorkspace)}`
      : "";
    redirect(`/me/workspaces?view=identity${workspacePart}#access-members`);
  }

  let workspaces: Awaited<ReturnType<typeof listUserWorkspaces>> = [];
  let degraded = false;
  try {
    workspaces = await listUserWorkspaces(userId);
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    degraded = true;
  }

  // An explicit, invalid workspace must fail closed. Falling back to another
  // company could expose the wrong identity's information.
  const selected = requestedWorkspace
    ? workspaces.find((item) => item.id === requestedWorkspace) ?? null
    : workspaces.find((item) => item.type === "personal") ?? workspaces[0] ?? null;
  const invalidRequestedWorkspace = Boolean(requestedWorkspace && !selected);

  return (
    <main dir="rtl" className="w-full">
      <DashboardPageHeader
        eyebrow="هویت عمومی"
        title="هویت و نمایش عمومی"
        subtitle="انتخاب کن نام و تصویر تو یا کسب‌وکارت روی محصول‌ها، نیازها و همراهی‌ها چگونه نمایش داده شود."
        icon={UserRound}
      />

      {degraded ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">
          اطلاعات هویت‌های مستقل تا پایان به‌روزرسانی دیتابیس موقتاً در دسترس نیست.
        </div>
      ) : null}

      {invalidRequestedWorkspace ? (
        <section className="mt-5 rounded-[24px] border border-rose-200 bg-rose-50 p-5" role="alert">
          <h2 className="text-sm font-black text-rose-900">این هویت در دسترس نیست</h2>
          <p className="mt-2 text-xs font-bold leading-6 text-rose-700">
            هویت انتخاب‌شده پیدا نشد یا دیگر به آن دسترسی نداری. برای امنیت، اطلاعات هویت دیگری جایگزین نمایش داده نمی‌شود.
          </p>
          <Link
            href="/me/workspaces?view=identity"
            className="mt-3 inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-white px-4 text-xs font-black text-violet-700 no-underline ring-1 ring-violet-100 transition-[background-color,box-shadow] duration-150 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
          >
            بازگشت به هویت‌های من
          </Link>
        </section>
      ) : null}

      {!degraded && !workspaces.length ? (
        <div className="mt-5 rounded-[28px] border border-dashed border-violet-200 bg-white p-8 text-center text-sm font-bold text-slate-500">
          هنوز هویت قابل مدیریتی پیدا نشد.
        </div>
      ) : null}

      {!invalidRequestedWorkspace && selected ? (
        <>
          {workspaces.length > 1 ? (
            <nav aria-label="انتخاب هویت برای ویرایش" className="mt-5 flex flex-wrap items-center gap-2">
              {workspaces.map((workspace) => (
                <Link
                  key={workspace.id}
                  href={`/me/workspaces?view=identity&workspace=${encodeURIComponent(workspace.id)}`}
                  aria-current={workspace.id === selected.id ? "page" : undefined}
                  className={`inline-flex min-h-11 max-w-full items-center rounded-xl border px-4 text-xs font-black no-underline transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 ${workspace.id === selected.id ? "border-violet-300 bg-violet-50 text-violet-800" : "border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50"}`}
                >
                  <span className="max-w-[170px] truncate">{workspace.displayName}</span>
                </Link>
              ))}
            </nav>
          ) : null}

          <div id="identity-editor">
            {selected.type === "personal" ? (
              <div className="mt-5"><PublicProfileEditorClient embedded /></div>
            ) : (
              <WorkspaceIdentityEditor workspaceId={selected.id} canEdit={canManageWorkspaceMembers(selected.role)} />
            )}
          </div>

          {selected.type === "organization" ? (
            <div className="mt-6 space-y-5">
              <PublicTeamManager workspaceId={selected.id} canAdmin={canManageWorkspaceMembers(selected.role)} />
              <WorkspaceAccessManager
                workspaceId={selected.id}
                workspaceName={selected.displayName}
                canAdmin={canManageWorkspaceMembers(selected.role)}
              />

              <details className="group rounded-[24px] border border-slate-200 bg-white">
                <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-[24px] px-5 py-3 text-xs font-black text-slate-600 outline-none transition-[background-color,color] duration-150 hover:bg-slate-50 focus-visible:ring-4 focus-visible:ring-violet-200 [&::-webkit-details-marker]:hidden">
                  <Settings2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  تنظیمات پیشرفته هویت
                </summary>
                <div className="border-t border-slate-100 px-1 pb-1">
                  <OwnershipTransferPanel
                    sourceWorkspaceId={selected.id}
                    canTransfer={canManageWorkspaceMembers(selected.role)}
                  />
                </div>
              </details>
            </div>
          ) : null}

        </>
      ) : null}
    </main>
  );
}
