import type { ReactNode } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, BarChart3, LockKeyhole } from "lucide-react";
import { PaymentStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { tryGetActiveWorkspaceForUser } from "@/lib/workspaces/context";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

type JsonObject = Record<string, unknown>;

function labelFor(key: string) {
  return key.replace(/[_-]+/g, " ").trim();
}

function renderValue(value: unknown): ReactNode {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") return value.toLocaleString("fa-IR");
  if (typeof value === "string" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    return <div className="grid gap-2">{value.map((item, index) => <div key={index} className="rounded-xl bg-slate-50 p-3">{renderValue(item)}</div>)}</div>;
  }
  if (typeof value === "object") {
    return <dl className="grid gap-2 sm:grid-cols-2">{Object.entries(value as JsonObject).map(([key, nested]) => <div key={key} className="rounded-xl bg-slate-50 p-3"><dt className="text-[11px] font-black text-slate-400">{labelFor(key)}</dt><dd className="mt-1 text-sm font-bold leading-7 text-slate-700">{renderValue(nested)}</dd></div>)}</dl>;
  }
  return "—";
}

export default async function InsightReportPage({ params }: Props) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue");
  // A purchased B2B report cannot exist before the revenue migration runs, so a
  // missing workspace table means "back to the centre" (which shows the pending
  // notice) rather than a crashed page.
  const membership = await tryGetActiveWorkspaceForUser(userId);
  if (!membership || membership.workspace.type !== WorkspaceType.organization) redirect("/me/revenue?view=insights");

  const slug = (await params).slug.trim();
  const report = await prisma.b2BInsightProduct.findUnique({ where: { slug } });
  if (!report || report.status !== "published") notFound();
  const access = await prisma.b2BPurchase.findFirst({
    where: {
      workspaceId: membership.workspace.id,
      insightProductId: report.id,
      payment: { status: PaymentStatus.success },
      OR: [{ accessExpiresAt: null }, { accessExpiresAt: { gt: new Date() } }],
    },
    select: { createdAt: true, accessExpiresAt: true },
    orderBy: { createdAt: "desc" },
  });
  if (!access) redirect("/me/revenue?view=insights");

  return <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-4 py-7 sm:px-6">
    <div className="mx-auto max-w-5xl">
      <Link href="/me/revenue?view=insights" className="inline-flex items-center gap-1 text-xs font-black text-violet-700 no-underline"><ArrowRight className="h-4 w-4" /> بینش بازار</Link>
      <header className="mt-4 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-7">
        <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><BarChart3 className="h-5 w-5" /></span><div><h1 className="text-xl font-black text-slate-950 sm:text-2xl">{report.title}</h1>{report.description ? <p className="mt-2 text-sm font-bold leading-7 text-slate-500">{report.description}</p> : null}</div></div>
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs font-black leading-6 text-emerald-800"><LockKeyhole className="h-4 w-4 shrink-0" /> این گزارش برای Workspace «{membership.workspace.displayName}» فعال است و فقط داده‌های تجمیعی/ناشناس را نمایش می‌دهد.</div>
      </header>
      <section className="mt-5 rounded-[28px] border border-violet-100 bg-white p-5 sm:p-7">
        <h2 className="text-base font-black text-slate-950">داده‌های گزارش</h2>
        <div className="mt-4 text-sm font-bold leading-7 text-slate-700">{renderValue(report.data)}</div>
      </section>
    </div>
  </main>;
}
