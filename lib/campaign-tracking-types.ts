export type TrackedCampaignPayment = {
  orderCode: string;
  title: string;
  description: string | null;
  amount: number;
  contributionAmount: number;
  shippingCost: number;
  status: string;
  success: boolean;
  createdAt: string;
  fulfillmentStatus: string;
  trackingCode: string | null;
  carrier: string | null;
  fulfillmentNote: string | null;
  fulfilledAt: string | null;
  rewardTitle: string | null;
  rewardDescription: string | null;
  rewardKind: string | null;
  rewardAmount: number | null;
  rewardDeliveryEstimate: string | null;
  rewardPickupInstructions: string | null;
  recipientName: string | null;
  shippingProvince: string | null;
  shippingCity: string | null;
  shippingAddress: string | null;
  postalCode: string | null;
};

export type TrackedCampaignUpdate = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
};

export type TrackedRoadmapStage = {
  id: string;
  title: string;
  description: string;
  status: "done" | "active" | "planned";
};

export type TrackedCampaign = {
  slug: string;
  title: string;
  href: string;
  detailHref: string;
  image: string | null;
  maker: string;
  makerRole: string;
  makerAvatar: string | null;
  summary: string | null;
  statusLabel: string;
  stage: string;
  gift: string | null;
  badges: string[];
  collected: number;
  goal: number;
  progress: number;
  supporters: number;
  daysLeft: number | null;
  endAt: string | null;
  deliveryDate: string | null;
  lifecycleStatus: string;
  fundStatus: string;
  fundingModel: string;
  paymentEnabled: boolean;
  discussionsCount: number;
  myContribution: number;
  myShippingTotal: number;
  myPayments: TrackedCampaignPayment[];
  supported: boolean;
  following: boolean;
  roadmap: TrackedRoadmapStage[];
  updates: TrackedCampaignUpdate[];
  lastActivityAt: string | null;
};
