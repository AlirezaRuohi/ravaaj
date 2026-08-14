import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { adminRoutes } from "../_lib/admin-config";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { accessSummary, hasPermission, permissionsForSession, ROUTE_POLICIES } from "@/lib/auth/admin-rbac";

const modeLabel: Record<string, string> = {
  read: "مشاهده",
  create: "ساخت",
  update: "ویرایش/تصمیم",
  delete: "حذف",
  sensitive: "حساس",
};

function PermissionPill({ children, active }: { children: ReactNode; active?: boolean }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-black ${active ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100" : "bg-slate-100 text-slate-500"}`}>{children}</span>;
}

export default async function Page() {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  const summary = accessSummary(session);
  const permissions = permissionsForSession(session);
  const routeRows = adminRoutes.map((route) => ({ route, policy: ROUTE_POLICIES[route.slug] })).filter((row) => row.policy);

  return (
    <div dir="rtl" className="space-y-5">
      <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_35px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black text-violet-600">RBAC / دسترسی‌های پنل</p>
            <h1 className="mt-2 text-2xl font-black text-slate-950">نقش‌ها و دسترسی‌های عملیاتی</h1>
            <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">این صفحه ماتریس دسترسی واقعی همین ادمین را نشان می‌دهد. مسیرهای منو، صفحات مستقیم و APIهای حساس با همین policy کنترل می‌شوند.</p>
          </div>
          <div className="rounded-2xl border border-violet-100 bg-violet-50 px-4 py-3 text-sm font-black text-violet-800">
            <p>{summary.admin.name ?? summary.admin.email}</p>
            <p className="mt-1 text-xs text-violet-500">{summary.admin.role}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {permissions.slice(0, 36).map((permission) => <PermissionPill key={permission} active>{permission}</PermissionPill>)}
          {permissions.length > 36 ? <PermissionPill>+{permissions.length - 36}</PermissionPill> : null}
        </div>
      </section>

      <section className="rounded-[28px] border border-slate-200 bg-white shadow-[0_14px_35px_rgba(15,23,42,0.04)]">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-black text-slate-950">ماتریس دسترسی صفحات</h2>
          <p className="mt-1 text-xs font-bold text-slate-400">سبز یعنی نقش فعلی اجازه دارد. خاکستری یعنی این عملیات برای نقش فعلی بسته است.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-right text-sm">
            <thead className="bg-slate-50 text-xs font-black text-slate-500">
              <tr>
                <th className="px-4 py-3">صفحه</th>
                <th className="px-4 py-3">گروه</th>
                {Object.values(modeLabel).map((label) => <th key={label} className="px-4 py-3">{label}</th>)}
                <th className="px-4 py-3">Permissionهای لازم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routeRows.map(({ route, policy }) => {
                const cells = ["read", "create", "update", "delete", "sensitive"] as const;
                return (
                  <tr key={route.slug} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-black text-slate-900">{route.title}</td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-400">{route.group}</td>
                    {cells.map((mode) => {
                      const required = policy[mode] ?? [];
                      const active = required.length ? hasPermission(session, required) : false;
                      return <td key={mode} className="px-4 py-3"><PermissionPill active={active}>{active ? "مجاز" : "بسته"}</PermissionPill></td>;
                    })}
                    <td className="max-w-xl px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {[...(policy.read ?? []), ...(policy.create ?? []), ...(policy.update ?? []), ...(policy.delete ?? []), ...(policy.sensitive ?? [])].filter((v, i, arr) => arr.indexOf(v) === i).map((permission) => <PermissionPill key={permission} active={hasPermission(session, permission)}>{permission}</PermissionPill>)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
