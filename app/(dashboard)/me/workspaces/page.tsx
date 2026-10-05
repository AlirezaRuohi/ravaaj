import Link from "next/link";
import { BriefcaseBusiness, CheckCircle2, Settings2, UserRound } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import { canManageWorkspaceMembers } from "@/lib/workspaces/types";
import PublicTeamManager from "@/components/workspaces/PublicTeamManager";
import WorkspaceAccessManager from "@/components/workspaces/WorkspaceAccessManager";
import WorkspaceIdentityEditor from "@/components/identity/WorkspaceIdentityEditor";
import IndependentIdentityCreator from "@/components/identity/IndependentIdentityCreator";
import OwnershipTransferPanel from "@/components/identity/OwnershipTransferPanel";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import PublicProfileEditorClient from "../public-profile/PublicProfileEditorClient";

export const metadata = { title: "هویت و نمایش عمومی | رواج" };
export const dynamic = "force-dynamic";

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function roleLabel(role: string) {
  if (role === "owner") return "مالک";
  if (role === "admin") return "مدیر";
  if (role === "content") return "مدیریت محتوا";
  if (role === "finance") return "امور مالی";
  return "عضو";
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

      {!invalidRequestedWorkspace && workspaces.length === 1 && selected ? (
        <section className="mt-5 rounded-[24px] border border-violet-200 bg-violet-50/60 p-4">
          <div className="flex items-center gap-3">
            <IdentityAvatar
              avatar={selected.avatar}
              name={selected.displayName}
              className="h-11 w-11 shrink-0"
              avatarClassName="rounded-2xl"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-black text-violet-600">هویت انتخاب‌شده</span>
              <strong className="mt-1 block truncate text-sm font-black text-slate-900">{selected.displayName}</strong>
              <small className="mt-1 block text-[11px] font-bold text-slate-500">
                {selected.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {roleLabel(selected.role)}
              </small>
            </span>
            <a
              href="#identity-editor"
              className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-violet-100 bg-white px-3 text-[10px] font-black text-violet-700 no-underline transition-[background-color,border-color,box-shadow] duration-150 hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200"
            >
              ویرایش هویت
            </a>
          </div>
        </section>
      ) : !invalidRequestedWorkspace && workspaces.length > 1 ? (
        <section aria-label="انتخاب هویت" className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => {
            const Icon = workspace.type === "personal" ? UserRound : BriefcaseBusiness;
            const active = workspace.id === selected?.id;
            return (
              <Link
                key={workspace.id}
                href={`/me/workspaces?view=identity&workspace=${encodeURIComponent(workspace.id)}`}
                aria-current={active ? "page" : undefined}
                className={`group min-h-[76px] cursor-pointer rounded-[24px] border p-4 no-underline transition-[background-color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transform-none ${active ? "border-violet-300 bg-violet-50 shadow-[0_5px_16px_rgba(76,29,149,.04)]" : "border-violet-100 bg-white hover:-translate-y-px hover:border-violet-200 hover:bg-violet-50/40"}`}
              >
                <div className="flex items-start gap-3">
                  <IdentityAvatar
                    avatar={workspace.avatar}
                    name={workspace.displayName}
                    className="h-11 w-11 shrink-0"
                    avatarClassName="rounded-2xl"
                  />
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-sm font-black text-slate-900">{workspace.displayName}</strong>
                    <small className="mt-1 block text-[11px] font-bold text-slate-500">
                      {workspace.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {roleLabel(workspace.role)}
                    </small>
                  </span>
                  {active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" /> : <Icon className="h-5 w-5 shrink-0 text-slate-300" aria-hidden="true" />}
                </div>
              </Link>
            );
          })}
        </section>
      ) : null}

      {!invalidRequestedWorkspace && selected ? (
        <>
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

          <IndependentIdentityCreator />
        </>
      ) : null}
    </main>
  );
}
