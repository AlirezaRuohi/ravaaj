import { Prisma } from "@prisma/client";

export type ProductMutationAnalyticsContext = {
  requestId?: string;
  sessionId?: string | null;
  anonymousId?: string | null;
  acquisitionChannel?: string | null;
  discoveryPlacement?: string | null;
};

function clean(value: string | null | undefined, max: number) {
  const normalized = typeof value === "string" ? value.trim() : "";
  return normalized ? normalized.slice(0, max) : null;
}

export function mutationRequestId(context?: ProductMutationAnalyticsContext) {
  const candidate = clean(context?.requestId, 64);
  return candidate || crypto.randomUUID();
}

export async function lockProductMutationRequest(
  tx: Prisma.TransactionClient,
  requestId: string,
) {
  await tx.$queryRaw<Array<{ locked: number }>>(
    Prisma.sql`
      SELECT 1::int AS "locked"
      FROM pg_advisory_xact_lock(hashtext(${`product-analytics-command:${requestId}`}))
    `,
  );
}

export async function findProductMutationReceipt(
  tx: Prisma.TransactionClient,
  requestId: string,
) {
  return tx.productInteractionEvent.findUnique({
    where: { requestId },
    select: {
      requestId: true,
      productId: true,
      userId: true,
      interactionType: true,
      transition: true,
      metadata: true,
    },
  });
}

export async function appendProductMutationEvent(
  tx: Prisma.TransactionClient,
  input: {
    requestId: string;
    productId: string;
    userId: string;
    interactionType: string;
    transition: string;
    context?: ProductMutationAnalyticsContext;
    metadata?: Record<string, string | number | boolean | null>;
  },
) {
  return tx.productInteractionEvent.create({
    data: {
      eventId: crypto.randomUUID(),
      requestId: input.requestId,
      productId: input.productId,
      userId: input.userId,
      interactionType: input.interactionType.slice(0, 64),
      transition: input.transition.slice(0, 32),
      sessionId: clean(input.context?.sessionId, 96),
      anonymousId: clean(input.context?.anonymousId, 96),
      acquisitionChannel: clean(input.context?.acquisitionChannel, 48),
      discoveryPlacement: clean(input.context?.discoveryPlacement, 64),
      metadata: input.metadata
        ? (input.metadata as Prisma.InputJsonValue)
        : undefined,
    },
  });
}

export function receiptMetadata(
  value: Prisma.JsonValue | null,
): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
