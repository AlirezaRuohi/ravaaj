import { prisma } from "@/lib/db/prisma";

const PREFIX = { campaign: "/hamrahi/", need: "/needs/", wallet: "/me?view=wallet" } as const;
const LABEL = { campaign: "همراهی", need: "نیاز", wallet: "کیف پول" } as const;

function toFaDigits(s: string | number) {
  return String(s).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
function formatToman(n: number) {
  return `${toFaDigits(n.toLocaleString("en-US"))} تومان`;
}
function faDate(d: Date) {
  return d.toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
}
function faDateTime(d: Date) {
  return `${faDate(d)} - ${d.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}`;
}

export type PaymentReceipt = {
  orderCode: string;
  title: string;
  amount: string;
  amountRaw: number;
  date: string;
  dateTime: string;
  method: string;
  gatewayRef: string;
  mock: boolean;
  status: string;
  statusLabel: string;
  payerName: string | null;
  payerPhone: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  deliveryAddress: string | null;
  postalCode: string | null;
  baseAmount: string | null;
  baseAmountRaw: number | null;
  shippingCost: string | null;
  shippingCostRaw: number;
  pickupInstructions: string | null;
  walletCashAmount: string | null;
  walletBonusAmount: string | null;
  gatewayAmount: string | null;
  purpose: string;
  entityKind: "campaign" | "need" | "wallet" | null;
  entityLabel: string | null;
  entityName: string | null;
  backHref: string | null;
};

export async function getPaymentReceipt(
  orderCode: string,
  viewer: { userId?: string | null; isAdmin?: boolean },
): Promise<PaymentReceipt | null> {
  const p = await prisma.payment.findUnique({
    where: { orderCode },
    include: {
      user: { select: { name: true, phone: true } },
      gateway: { select: { displayName: true, mode: true } },
      campaign: { select: { slug: true, title: true } },
      need: { select: { slug: true, title: true } },
      campaignOrder: { select: { recipientName: true, recipientPhone: true, shippingProvince: true, shippingCity: true, shippingAddress: true, postalCode: true, rewardAmount: true, rewardShippingCost: true, rewardPickupInstructions: true } },
      allocations: { select: { source: true, amount: true } },
    },
  });
  if (!p || (!viewer.isAdmin && (!viewer.userId || p.userId !== viewer.userId))) return null;
  const meta = (p.metadata ?? {}) as Record<string, unknown>;
  const entityKind: PaymentReceipt["entityKind"] = p.purpose === "wallet_topup" ? "wallet" : p.campaignId ? "campaign" : p.needId ? "need" : null;
  const entitySlug = p.campaign?.slug ?? p.need?.slug ?? null;
  const entityName = p.purpose === "wallet_topup" ? "شارژ کیف پول" : p.campaign?.title ?? p.need?.title ?? null;
  const allocation = Object.fromEntries(p.allocations.map((row) => [row.source, row.amount])) as Record<string, number>;
  const method = p.method === "wallet"
    ? "کیف پول رواج"
    : p.method === "mixed"
      ? "پرداخت ترکیبی کیف پول و درگاه"
      : p.gateway?.displayName ?? (p.mock ? "شبیه‌ساز پرداخت رواج" : "پرداخت ثبت‌شده");
  return {
    orderCode: p.orderCode,
    title: p.title,
    amount: formatToman(p.amount),
    amountRaw: p.amount,
    date: faDate(p.createdAt),
    dateTime: faDateTime(p.createdAt),
    method,
    gatewayRef: p.gatewayRef ?? p.orderCode,
    mock: p.mock,
    status: p.status,
    statusLabel: p.mock
      ? (p.status === "success" ? "شبیه‌سازی موفق" : "شبیه‌سازی ناموفق")
      : p.status === "success" ? "موفق" : p.status === "failed" ? "ناموفق" : p.status === "refunded" ? "بازگشت داده شد" : p.status,
    payerName: (meta.payerName as string | null) ?? p.user?.name ?? null,
    payerPhone: (meta.payerPhone as string | null) ?? p.user?.phone ?? null,
    recipientName: p.campaignOrder?.recipientName ?? (meta.recipientName as string | null) ?? null,
    recipientPhone: p.campaignOrder?.recipientPhone ?? (meta.recipientPhone as string | null) ?? null,
    deliveryAddress: p.campaignOrder?.shippingAddress
      ? [p.campaignOrder.shippingProvince, p.campaignOrder.shippingCity, p.campaignOrder.shippingAddress].filter(Boolean).join("، ")
      : ((meta.shippingAddress as string | null) ? [meta.shippingProvince, meta.shippingCity, meta.shippingAddress].filter(Boolean).join("، ") : null),
    postalCode: p.campaignOrder?.postalCode ?? (meta.postalCode as string | null) ?? null,
    baseAmount: p.campaignOrder?.rewardAmount != null ? formatToman(p.campaignOrder.rewardAmount) : null,
    baseAmountRaw: p.campaignOrder?.rewardAmount ?? null,
    shippingCost: (p.campaignOrder?.rewardShippingCost ?? 0) > 0 ? formatToman(p.campaignOrder!.rewardShippingCost) : null,
    shippingCostRaw: p.campaignOrder?.rewardShippingCost ?? 0,
    pickupInstructions: p.campaignOrder?.rewardPickupInstructions ?? (meta.pickupInstructions as string | null) ?? null,
    walletCashAmount: allocation.wallet_cash ? formatToman(allocation.wallet_cash) : null,
    walletBonusAmount: allocation.wallet_bonus ? formatToman(allocation.wallet_bonus) : null,
    gatewayAmount: allocation.gateway ? formatToman(allocation.gateway) : null,
    purpose: p.purpose,
    entityKind,
    entityLabel: entityKind ? LABEL[entityKind] : null,
    entityName,
    backHref: entityKind === "wallet" ? PREFIX.wallet : entityKind && entitySlug ? `${PREFIX[entityKind]}${encodeURIComponent(entitySlug)}` : null,
  };
}
