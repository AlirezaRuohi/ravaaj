import { prisma } from "@/lib/db/prisma";

const PREFIX = { campaign: "/hamrahi/", need: "/needs/" } as const;
const LABEL = { campaign: "همراهی", need: "نیاز" } as const;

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
  entityKind: "campaign" | "need" | null;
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
    },
  });
  if (!p || (!viewer.isAdmin && (!viewer.userId || p.userId !== viewer.userId))) return null;
  const meta = (p.metadata ?? {}) as Record<string, unknown>;
  const entityKind: PaymentReceipt["entityKind"] = p.campaignId ? "campaign" : p.needId ? "need" : null;
  const entitySlug = p.campaign?.slug ?? p.need?.slug ?? null;
  const entityName = p.campaign?.title ?? p.need?.title ?? null;
  return {
    orderCode: p.orderCode,
    title: p.title,
    amount: formatToman(p.amount),
    amountRaw: p.amount,
    date: faDate(p.createdAt),
    dateTime: faDateTime(p.createdAt),
    method: p.gateway?.displayName ?? (p.mock ? "شبیه‌ساز پرداخت رواج" : "پرداخت ثبت‌شده"),
    gatewayRef: p.gatewayRef ?? p.orderCode,
    mock: p.mock,
    status: p.status,
    statusLabel: p.mock
      ? (p.status === "success" ? "شبیه‌سازی موفق" : "شبیه‌سازی ناموفق")
      : p.status === "success" ? "موفق" : p.status === "failed" ? "ناموفق" : p.status === "refunded" ? "بازگشت داده شد" : p.status,
    payerName: (meta.payerName as string | null) ?? p.user?.name ?? null,
    payerPhone: (meta.payerPhone as string | null) ?? p.user?.phone ?? null,
    entityKind,
    entityLabel: entityKind ? LABEL[entityKind] : null,
    entityName,
    backHref: entityKind && entitySlug ? `${PREFIX[entityKind]}${encodeURIComponent(entitySlug)}` : null,
  };
}
