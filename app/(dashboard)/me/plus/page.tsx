import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { listUserWorkspaces } from "@/lib/workspaces/service";
import { prisma } from "@/lib/db/prisma";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { resolvePlusV2Access } from "@/lib/revenue/plus-v2-access";
import PlusDashboardClient from "./PlusDashboardClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "پلن‌ها و خدمات رواج پلاس | رواج", robots: { index: false, follow: false } };

export default async function PlusHub({ searchParams }: {
  searchParams: Promise<{ workspaceId?: string; workspace?: string; view?: string; productId?: string }>;
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/plus");
  const workspaces = await listUserWorkspaces(userId);
  const params = await searchParams;
  const requested = params.workspaceId || params.workspace;
  const selected = workspaces.find(w => w.id === requested) ?? workspaces[0];
  if (!selected) return <main dir="rtl" className="mx-auto max-w-3xl p-6">
    <h1 className="text-2xl font-black">رواج پلاس</h1>
    <p className="mt-3 text-sm text-slate-600">برای استفاده از رواج پلاس، ابتدا فضای کاری خودت را تکمیل کن.</p>
  </main>;
  const now = new Date();
  const [plans, addons, controls, subs] = await Promise.allSettled([
    prisma.plusV2Price.findMany({
      where: { active: true, approvedAt: { not: null }, currency: "IRT" },
      select: { planKey: true, termMonths: true, amount: true },
    }),
    prisma.plusV2AddonPrice.findMany({
      where: { active: true, approvedAt: { not: null }, currency: "IRT" },
      select: { code: true, termMonths: true, units: true, amount: true },
      orderBy: [{ code: "asc" }, { amount: "asc" }],
      take: 250,
    }),
    readPlusPublicAddonStates(),
    prisma.plusV2Subscription.findMany({
      where: {
        OR: [{ ownerUserId: userId }, { workspaceId: selected.id }],
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
      },
      select: {
        id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
        billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true,
      },
      take: 100,
    }),
  ]);
  const subscriptions = subs.status === "fulfilled" ? subs.value : [];
  const access = subs.status === "fulfilled"
    ? resolvePlusV2Access({ userId, workspaceId: selected.id, subscriptions, now })
    : null;
  const periods = subscriptions.filter(s =>
    (s.ownerUserId === userId && s.workspaceId === null)
    || s.workspaceId === selected.id
  ).filter(s => ["discover", "growth", "peak"].includes(s.planKey))
    .map(s => ({
      planKey: s.planKey, scope: s.workspaceId === null ? "personal" as const : "workspace" as const,
      expiresAt: s.currentPeriodEnd.toISOString(),
    }));
  return <PlusDashboardClient
    view={params.view === "services" ? "services" : "plans"}
    initialProductId={params.productId}
    workspaces={workspaces.map(w => ({ id: w.id, name: w.displayName }))}
    workspaceId={selected.id}
    workspaceName={selected.displayName}
    periods={periods}
    access={access ? { account: access.account, workspace: access.workspace, workspacePlanKey: access.workspacePlanKey, personalPlanKeys: access.personalPlanKeys } : null}
    planPrices={plans.status === "fulfilled" ? plans.value : []}
    addonPrices={addons.status === "fulfilled" ? addons.value : []}
    addonStates={controls.status === "fulfilled" ? controls.value : null}
    pricesAvailable={plans.status === "fulfilled" && addons.status === "fulfilled"}
  />;
}
