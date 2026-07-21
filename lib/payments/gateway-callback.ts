import crypto from "crypto";
import { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export function callbackPayloadHash(payload: unknown) {
  return crypto.createHash("sha256").update(canonicalJson(payload)).digest("hex");
}

export function deviceFingerprintFromRequest(request: Request) {
  const explicit = request.headers.get("x-device-id")?.trim().slice(0, 200);
  const material = explicit || [
    request.headers.get("user-agent") ?? "unknown-agent",
    request.headers.get("accept-language") ?? "unknown-language",
  ].join("|");
  return crypto.createHash("sha256").update(material).digest("hex");
}

export async function claimGatewayCallback(tx: Tx, input: {
  paymentId: string;
  provider: string;
  eventKey: string;
  outcome: "success" | "failed";
  payloadHash: string;
  clientIp?: string | null;
  deviceFingerprint?: string | null;
}) {
  const provider = input.provider.trim().toLowerCase();
  const eventKey = input.eventKey.trim();
  if (!provider || !eventKey) throw new Error("شناسه Callback درگاه کامل نیست.");
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`gateway-event:${provider}:${eventKey}`}))`;
  const existing = await tx.paymentGatewayEvent.findUnique({
    where: { provider_eventKey: { provider, eventKey } },
  });
  if (existing) {
    const same = existing.paymentId === input.paymentId
      && existing.outcome === input.outcome
      && existing.payloadHash === input.payloadHash;
    if (!same) throw new Error("Callback تکراری با محتوای متناقض دریافت شد.");
    return { event: existing, duplicate: true as const };
  }
  const event = await tx.paymentGatewayEvent.create({
    data: {
      paymentId: input.paymentId,
      provider,
      eventKey,
      outcome: input.outcome,
      payloadHash: input.payloadHash,
      clientIp: input.clientIp ?? null,
      deviceFingerprint: input.deviceFingerprint ?? null,
    },
  });
  return { event, duplicate: false as const };
}

export async function markGatewayCallbackProcessed(tx: Tx, eventId: string) {
  return tx.paymentGatewayEvent.updateMany({
    where: { id: eventId, processedAt: null },
    data: { processedAt: new Date() },
  });
}
