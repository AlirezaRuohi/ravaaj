import { z } from "zod";
import { DISCOVERY_PLACEMENTS, PRODUCT_EVENT_TYPES } from "./contract";

const nullableString = (max: number) => z.string().trim().max(max).nullable().optional();

export const productAnalyticsEventSchema = z.object({
  eventId: z.string().uuid(),
  schemaVersion: z.literal(1),
  eventType: z.enum(PRODUCT_EVENT_TYPES),
  productId: z.string().trim().max(120).optional(),
  productSlug: z.string().trim().max(180).optional(),
  pageViewId: z.string().uuid().optional(),
  exposureId: z.string().uuid().optional(),
  occurredAt: z.string().datetime(),
  targetKind: z.enum(["website", "demo", "primary", "share"]).optional(),
  promotionOrderId: z.string().trim().max(120).optional(),
  context: z.object({
    anonymousId: z.string().uuid(),
    sessionId: z.string().uuid(),
    entryPath: z.string().startsWith("/").max(300),
    entryAt: z.string().datetime(),
    referrerHost: nullableString(160),
    acquisitionChannel: z.enum(["search", "social", "referral", "campaign", "direct_or_unknown"]),
    utmSource: nullableString(160),
    utmMedium: nullableString(160),
    utmCampaign: nullableString(160),
    utmContent: nullableString(160),
    utmTerm: nullableString(160),
    discoveryPlacement: z.enum(DISCOVERY_PLACEMENTS).nullable().optional(),
    discoveryPath: nullableString(300),
    placementId: nullableString(120),
    discoveryAt: z.string().datetime().nullable().optional(),
  }).strict(),
}).strict()
  .refine((value) => Boolean(value.productId || value.productSlug), "productId یا productSlug الزامی است")
  .refine((value) => value.eventType !== "view_product" || Boolean(value.pageViewId), "pageViewId برای بازدید محصول الزامی است");
