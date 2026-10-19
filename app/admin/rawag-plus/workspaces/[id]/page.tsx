import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

function when(value: Date) {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(value);
}
function asNumber(value: number) { return value.toLocaleString("fa-IR"); }

export default async function PlusWorkspaceDossierPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "settings.manage")) redirect("/403");
  const id = (await params).id;
  const workspace = await prisma.workspace.findUnique({
    where: { id },
    select: {
      id: true, displayName: true, slug: true, status: true, type: true,
      members: { take: 50, orderBy: { joinedAt: "desc" }, select: {
        role: true, status: true, user: { select: { id: true, name: true, username: true } },
      } },
      subscriptions: { take: 20, orderBy: { createdAt: "desc" }, select: {
        id: true, status: true, accessSource: true, currentPeriodStart: true, currentPeriodEnd: true,
        plan: { select: { key: true, name: true } },
      } },
      _count: { select: {
        products: true, needs: true, campaigns: true, billedPayments: true,
        mediaAssets: true, plusGiftGrants: true,
      } },
    },
  });
  if (!workspace) notFound();
  const [payments, grants, media] = await Promise.all([
    prisma.payment.findMany({ where: { billingWorkspaceId: workspace.id }, take: 15,
      orderBy: { createdAt: "desc" },
      select: { id: true, orderCode: true, amount: true, currency: true,
        purpose: true, status: true, createdAt: true } }),
    prisma.plusGiftGrant.findMany({ where: { workspaceId: workspace.id }, take: 15,
      orderBy: { createdAt: "desc" },
      select: { id: true, source: true, status: true, adminReason: true,
        startsAt: true, endsAt: true, canonicalUserId: true } }),
    prisma.mediaAsset.aggregate({ where: { workspaceId: workspace.id, deletedAt: null }, _sum: { size: true } }),
  ]);
  const stats: Array<[string, number]> = [
    ["محصولات", workspace._count.products],
    ["نیازها", workspace._count.needs],
    ["همراهی‌ها", workspace._count.campaigns],
    ["پرداخت‌ها", workspace._count.billedPayments],
    ["رسانه‌ها", workspace._count.mediaAssets],
    ["هدیه‌ها", workspace._count.plusGiftGrants],
  ];
  return <main dir="rtl" className="mx-auto w-full max-w-[1180px] space-y-5 pb-12">
    <header className="rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50 to-white p-5 sm:p-7">
      <Link href="/admin/rawag-plus" className="text-xs font-black text-violet-700 hover:underline">بازگشت به مدیریت رواج پلاس</Link>
      <h1 className="mt-3 text-xl font-black text-slate-950 sm:text-2xl">پرونده فضای کاری: {workspace.displayName}</h1>
      <p className="mt-2 break-all text-xs text-slate-500" dir="ltr">{workspace.id}</p>
      <p className="mt-2 text-xs font-bold text-slate-700">وضعیت: {workspace.status} · نوع: {workspace.type} · اسلاگ: {workspace.slug}</p>
    </header>
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {stats.map(([label,value]) => <article key={label} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-xs font-bold text-slate-500">{label}</p>
        <p className="mt-2 text-xl font-black text-slate-900">{asNumber(value)}</p>
      </article>)}
    </section>
    <section className="rounded-2xl border border-violet-100 bg-white p-4">
      <h2 className="font-black text-slate-950">مصرف فضای رسانه‌ای ثبت‌شده</h2>
      <p className="mt-2 text-sm font-bold text-slate-600">{asNumber(media._sum.size ?? 0)} بایت، فقط فایل‌های حذف‌نشده</p>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-black text-slate-950">اعضای فضای کاری</h2>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {workspace.members.map((member) => <div key={member.user.id} className="min-w-0 rounded-xl border border-slate-100 p-3 text-xs">
          <Link href={"/admin/users/" + encodeURIComponent(member.user.id)} className="font-black text-violet-700 hover:underline">{member.user.name || member.user.username || member.user.id}</Link>
          <p className="mt-1 text-slate-500">{member.role} · {member.status}</p>
        </div>)}
        {!workspace.members.length && <p className="text-xs text-slate-500">عضوی ثبت نشده است.</p>}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-black text-slate-950">اشتراک‌ها و دسترسی‌ها</h2>
      <div className="mt-3 grid gap-2">
        {workspace.subscriptions.map((sub) => <article key={sub.id} className="rounded-xl border border-slate-100 p-3 text-xs">
          <p className="font-black text-slate-900">{sub.plan.name} ({sub.plan.key})</p>
          <p className="mt-1 text-slate-500">{sub.accessSource} · {sub.status} · {when(sub.currentPeriodStart)} تا {when(sub.currentPeriodEnd)}</p>
        </article>)}
        {!workspace.subscriptions.length && <p className="text-xs text-slate-500">اشتراکی ثبت نشده است.</p>}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-black text-slate-950">پرداخت‌ها و سفارش‌های منتسب به این فضای کاری</h2>
      <div className="admin-scrollbar mt-3 overflow-x-auto">
        <table className="w-full min-w-[600px] text-right text-xs">
          <thead><tr className="text-slate-500"><th className="p-2">کد</th><th className="p-2">مبلغ و واحد</th><th className="p-2">منظور</th><th className="p-2">وضعیت</th><th className="p-2">زمان</th></tr></thead>
          <tbody>{payments.map((payment) => <tr key={payment.id} className="border-t border-slate-100">
            <td className="p-2 font-mono" dir="ltr">{payment.orderCode}</td>
            <td className="p-2">{asNumber(payment.amount)} {payment.currency}</td>
            <td className="p-2">{payment.purpose}</td><td className="p-2">{payment.status}</td><td className="p-2">{when(payment.createdAt)}</td>
          </tr>)}</tbody>
        </table>
        {!payments.length && <p className="p-3 text-xs text-slate-500">پرداخت منتسبی ثبت نشده است.</p>}
      </div>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="font-black text-slate-950">هدیه‌ها و دوره‌ها</h2>
      <div className="mt-3 grid gap-2">
        {grants.map((grant) => <div key={grant.id} className="rounded-xl border border-slate-100 p-3 text-xs">
          <p className="font-bold text-slate-900">{grant.source} · {grant.status}</p>
          <p className="mt-1 text-slate-500">{when(grant.startsAt)} تا {when(grant.endsAt)}</p>
          <p className="mt-1 break-words text-slate-500">{grant.adminReason || "بدون توضیح"}</p>
        </div>)}
        {!grants.length && <p className="text-xs text-slate-500">هدیه‌ای ثبت نشده است.</p>}
      </div>
    </section>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-900">
      تیکت‌های پشتیبانی در مدل فعلی به فضای کاری متصل نیستند؛ برای جلوگیری از نسبت‌دادن اشتباه، تیکت‌های شخصی اعضا در این پرونده به عنوان تیکت فضای کاری نمایش داده نمی‌شوند. جزئیات این صفحه برای ادمین دارای مجوز است.
    </p>
  </main>;
}
