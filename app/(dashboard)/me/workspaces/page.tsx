import Link from "next/link";
import { BriefcaseBusiness, CheckCircle2, UserRound, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import { canManageWorkspaceMembers } from "@/lib/workspaces/types";
import PublicTeamManager from "@/components/workspaces/PublicTeamManager";
import WorkspaceIdentityEditor from "@/components/identity/WorkspaceIdentityEditor";
import IndependentIdentityCreator from "@/components/identity/IndependentIdentityCreator";
import OwnershipTransferPanel from "@/components/identity/OwnershipTransferPanel";
import PublicProfileEditorClient from "../public-profile/PublicProfileEditorClient";

export const metadata = { title: "هویت و همکاری | رواج" };
export const dynamic = "force-dynamic";

type Props = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function WorkspaceManagementPage({ searchParams }: Props) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/workspaces");

  const params = (await searchParams) ?? {};
  const view = first(params.view) === "members" ? "members" : "identity";
  const requestedWorkspace = first(params.workspace);

  let workspaces: Awaited<ReturnType<typeof listUserWorkspaces>> = [];
  let degraded = false;
  try {
    workspaces = await listUserWorkspaces(userId);
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    degraded = true;
  }

  const selected = workspaces.find((item) => item.id === requestedWorkspace)
    ?? (view === "members" ? workspaces.find((item) => item.type === "organization") : null)
    ?? workspaces.find((item) => item.type === "personal")
    ?? workspaces[0]
    ?? null;

  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl">
      <header>
        <p className="text-xs font-black text-violet-600">هویت عمومی</p>
        <h1 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">هویت و همکاری</h1>
        <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">هویت منتشرکننده از حساب ورود جداست؛ همکاری تیمی اختیاری است و برای داشتن نام یا تصویر عمومی اجباری نیست.</p>
      </header>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
        <Link href={`/me/workspaces?view=identity${selected ? `&workspace=${encodeURIComponent(selected.id)}` : ""}`} className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-xs font-black no-underline ${view === "identity" ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-slate-600"}`}><UserRound className="h-4 w-4" /> هویت و نمایش عمومی</Link>
        <Link href={`/me/workspaces?view=members${selected ? `&workspace=${encodeURIComponent(selected.id)}` : ""}`} className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-xs font-black no-underline ${view === "members" ? "bg-violet-700 text-white" : "border border-violet-100 bg-white text-slate-600"}`}><UsersRound className="h-4 w-4" /> همکاران و دسترسی‌ها</Link>
      </div>

      {degraded ? <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs font-black leading-6 text-amber-800">اطلاعات هویت‌های مستقل تا پایان به‌روزرسانی دیتابیس موقتاً در دسترس نیست.</div> : null}

      {!degraded && !workspaces.length ? <div className="mt-5 rounded-[28px] border border-dashed border-violet-200 bg-white p-8 text-center text-sm font-bold text-slate-500">هنوز هویت قابل مدیریتی پیدا نشد.</div> : null}

      {workspaces.length === 1 && selected ? (
        <section className="mt-5 rounded-[24px] border border-violet-200 bg-violet-50/60 p-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100">
              {selected.type === "personal" ? <UserRound className="h-5 w-5" /> : <BriefcaseBusiness className="h-5 w-5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-black text-violet-600">هویت فعلی</span>
              <strong className="mt-1 block truncate text-sm font-black text-slate-900">{selected.displayName}</strong>
              <small className="mt-1 block text-[11px] font-bold text-slate-400">{selected.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {selected.role}</small>
            </span>
            <a href="#identity-editor" className="rounded-xl border border-violet-100 bg-white px-3 py-2 text-[10px] font-black text-violet-700 no-underline">ویرایش هویت</a>
          </div>
        </section>
      ) : workspaces.length > 1 ? (
        <section className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => {
            const Icon = workspace.type === "personal" ? UserRound : BriefcaseBusiness;
            const active = workspace.id === selected?.id;
            return (
              <Link key={workspace.id} href={`/me/workspaces?view=${view}&workspace=${encodeURIComponent(workspace.id)}`} className={`rounded-[24px] border p-4 no-underline transition ${active ? "border-violet-300 bg-violet-50 shadow-[0_14px_36px_rgba(124,58,237,.10)]" : "border-violet-100 bg-white hover:border-violet-200"}`}>
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100"><Icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1"><strong className="block truncate text-sm font-black text-slate-900">{workspace.displayName}</strong><small className="mt-1 block text-[11px] font-bold text-slate-400">{workspace.type === "personal" ? "هویت شخصی" : "هویت مستقل"} · {workspace.role}</small></span>
                  {active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-violet-600" /> : null}
                </div>
              </Link>
            );
          })}
        </section>
      ) : null}

      {view === "identity" && selected ? (
        <>
          <div id="identity-editor">
            {selected.type === "personal" ? (
              <div className="mt-5"><PublicProfileEditorClient embedded /></div>
            ) : (
              <WorkspaceIdentityEditor workspaceId={selected.id} canEdit={canManageWorkspaceMembers(selected.role)} />
            )}
          </div>
          <OwnershipTransferPanel sourceWorkspaceId={selected.id} canTransfer={canManageWorkspaceMembers(selected.role)} />
          <div className="mt-5 rounded-[24px] border border-violet-100 bg-white p-4 text-xs font-bold leading-6 text-slate-500">
            همکاری اختیاری است. اگر این هویت به همکار نیاز دارد، از تب <Link href={`/me/workspaces?view=members&workspace=${encodeURIComponent(selected.id)}`} className="font-black text-violet-700 underline">همکاران و دسترسی‌ها</Link> استفاده کن؛ در غیر این صورت همین هویت بدون تیم هم کامل است.
          </div>
          <IndependentIdentityCreator />
        </>
      ) : null}

      {view === "members" && selected ? (
        <section className="mt-5">
          {selected.type === "organization" ? (
            <PublicTeamManager workspaceId={selected.id} canAdmin={canManageWorkspaceMembers(selected.role)} />
          ) : (
            <div className="rounded-[28px] border border-violet-100 bg-white p-6">
              <h2 className="text-base font-black text-slate-950">همکاری برای هویت شخصی اجباری نیست</h2>
              <p className="mt-2 text-sm font-bold leading-7 text-slate-500">برای مدیریت همکاران، یک هویت مستقل سازمانی را از انتخاب‌گر بالا انتخاب کن. حساب شخصی بدون ساخت تیم هم قابل استفاده است.</p>
            </div>
          )}
        </section>
      ) : null}
    </main>
  );
}
