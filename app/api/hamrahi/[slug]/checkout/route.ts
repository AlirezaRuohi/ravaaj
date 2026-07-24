import { NextResponse } from "next/server";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { canAcceptCampaignPayment, normalizeRewardKind } from "@/lib/campaign-finance";
import { parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { decodeSlug } from "@/lib/slugify";
import { getSessionUserId } from "@/lib/auth/session";
import { citiesForProvince, parseIranLocation } from "@/lib/iran-locations";
import { isCreatorSettlementVerified } from "@/lib/campaign-settlement";
import { listAvailablePaymentGateways } from "@/lib/payments/gateways";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rewardKey = new URL(request.url).searchParams.get("reward") ?? "";
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    include: {
      rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } },
      creator: { select: { creator: { select: { metadata: true } } } },
    },
  });
  if (!campaign || (campaign.status !== ReviewStatus.approved && campaign.status !== ReviewStatus.published)) {
    return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  }
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "برای ادامه پرداخت وارد حساب کاربری شو." }, { status: 401 });

  const lifecycleAccess = canAcceptCampaignPayment({ lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: true, endAt: campaign.endAt });
  if (!lifecycleAccess.ok) return NextResponse.json({ error: lifecycleAccess.reason }, { status: 409 });

  const settlementVerified = isCreatorSettlementVerified(campaign.creator?.creator?.metadata);
  const availableGateways = await listAvailablePaymentGateways(userId, { campaign, settlementVerified });
  if (!availableGateways.length) {
    return NextResponse.json({ error: "درگاه فعالی برای این همراهی در دسترس نیست." }, { status: 409 });
  }
  const walletAllowed = campaign.paymentEnabled && settlementVerified;
  const meta = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata) ? campaign.metadata as Record<string, unknown> : {};
  const allowOpenSupport = Boolean(meta.allowOpenSupport) || parseCampaignAmount(meta.minPledge) > 0;
  const openSupportMinAmount = parseCampaignAmount(meta.openSupportMinAmount ?? meta.minPledge);
  const selected = rewardKey === "open-support" && allowOpenSupport
    ? { id: "open-support", legacyId: null, title: "حمایت بدون هدیه", amount: openSupportMinAmount, kind: "donation", requiresShipping: false, addressRequired: false, deliveryEstimate: null, deliveryDaysAfterEnd: null }
    : campaign.rewardTiers.find((reward) => reward.id === rewardKey || reward.legacyId === rewardKey);
  if (!selected) return NextResponse.json({ error: "هدیه انتخاب‌شده معتبر نیست." }, { status: 404 });
  const kind = normalizeRewardKind(selected.kind);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      phone: true,
      city: true,
      address: true,
      postalCode: true,
      addresses: { orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }], take: 12 },
    },
  });
  const location = parseIranLocation(user?.city);
  const legacyAddress = user && user.address && location.province && location.city && (user.postalCode ?? "").length === 10
    ? { id: "profile-default", label: "آدرس پیش‌فرض حساب", recipientName: user.name ?? "", recipientPhone: user.phone ?? "", province: location.province, city: location.city, address: user.address, postalCode: user.postalCode ?? "", isDefault: true }
    : null;
  const validStoredAddresses = (user?.addresses ?? []).filter((address) =>
    address.recipientName.trim().length >= 3
    && /^(?:98|0)?9\d{9}$/.test(address.recipientPhone.replace(/\D/g, ""))
    && citiesForProvince(address.province).includes(address.city as never)
    && address.address.trim().length >= 10
    && /^\d{10}$/.test(address.postalCode),
  );
  const savedAddresses = validStoredAddresses.length
    ? validStoredAddresses.map((address) => ({ id: address.id, label: address.label, recipientName: address.recipientName, recipientPhone: address.recipientPhone, province: address.province, city: address.city, address: address.address, postalCode: address.postalCode, isDefault: address.isDefault }))
    : legacyAddress ? [legacyAddress] : [];
  const savedAddress = savedAddresses[0] ?? null;
  return NextResponse.json({
    campaign: { title: campaign.title, fundingModel: campaign.fundingModel, endAt: campaign.endAt, fundStatus: campaign.fundStatus },
    reward: {
      id: selected.id,
      title: selected.title,
      amount: selected.amount + ("shippingCost" in selected ? selected.shippingCost : 0),
      baseAmount: selected.amount,
      shippingCost: "shippingCost" in selected ? selected.shippingCost : 0,
      perUserLimit: "perUserLimit" in selected ? selected.perUserLimit : null,
      pickupInstructions: "pickupInstructions" in selected ? selected.pickupInstructions : null,
      kind,
      requiresShipping: selected.requiresShipping,
      addressRequired: selected.addressRequired,
      deliveryEstimate: "deliveryEstimate" in selected ? selected.deliveryEstimate : null,
      deliveryDaysAfterEnd: "deliveryDaysAfterEnd" in selected ? selected.deliveryDaysAfterEnd : null,
      isOpenSupport: selected.id === "open-support",
      minimumAmount: selected.id === "open-support" ? selected.amount : null,
    },
    savedAddress,
    savedAddresses,
    walletAllowed,
    allowedGatewayKeys: availableGateways.map((gateway) => gateway.key),
  });
}
