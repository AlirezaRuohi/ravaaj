import type { Metadata } from "next";
import GatewayClient, { type GatewayInitialParams } from "./GatewayClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "انتخاب درگاه پرداخت | رواج",
  description: "انتخاب درگاه‌های فعال و مجاز حساب کاربری در رواج",
  robots: { index: false, follow: false, nocache: true },
};

type GatewayPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined, maxLength: number): string | undefined {
  const resolved = Array.isArray(value) ? value[0] : value;
  const normalized = resolved?.trim();
  return normalized ? normalized.slice(0, maxLength) : undefined;
}

export default async function GatewayPage({ searchParams }: GatewayPageProps) {
  const params = await searchParams;
  const initialParams: GatewayInitialParams = {
    amount: firstValue(params.amount, 64),
    title: firstValue(params.title, 240),
    order: firstValue(params.order, 160),
    campaign: firstValue(params.campaign, 160),
    reward: firstValue(params.reward, 160),
    need: firstValue(params.need, 160),
    promotion: firstValue(params.promotion, 160),
    plan: firstValue(params.plan, 80),
    cycle: firstValue(params.cycle, 32),
    insight: firstValue(params.insight, 160),
    workspace: firstValue(params.workspace, 160),
    purpose: firstValue(params.purpose, 80),
    attempt: firstValue(params.attempt, 4096),
  };

  return <GatewayClient initialParams={initialParams} />;
}
