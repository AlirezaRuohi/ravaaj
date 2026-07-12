import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export type ReviewableContentType = "product" | "need" | "campaign";

type QueueEditInput = {
  contentType: ReviewableContentType;
  contentId: string;
  contentSlug: string;
  contentTitle: string;
  ownerUserId: string;
  proposedFields: Record<string, unknown>;
  currentSnapshot?: Record<string, unknown>;
  highRiskFields?: string[];
  requestScope?: string;
  dedupePending?: boolean;
};

function safeJson(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value ?? {})) as Record<string, unknown>;
}

export async function queueContentEditRequest(input: QueueEditInput) {
  const proposedFields = safeJson(input.proposedFields);
  const changedFields = Object.keys(proposedFields).filter(
    (key) => proposedFields[key] !== undefined,
  );
  if (!changedFields.length)
    throw new Error("تغییری برای بررسی ارسال نشده است.");

  const highRisk = new Set(input.highRiskFields ?? []);
  const riskLevel = changedFields.some((field) => highRisk.has(field))
    ? "high"
    : "medium";
  const now = new Date().toISOString();
  const requestId = `CER-${crypto.randomUUID().slice(0, 12).toUpperCase()}`;
  const requestData = {
    id: requestId,
    title: `ویرایش «${input.contentTitle}»`,
    status: "submitted",
    contentType: input.contentType,
    contentId: input.contentId,
    contentSlug: input.contentSlug,
    productId: input.contentType === "product" ? input.contentId : undefined,
    productSlug:
      input.contentType === "product" ? input.contentSlug : undefined,
    needId: input.contentType === "need" ? input.contentId : undefined,
    needSlug: input.contentType === "need" ? input.contentSlug : undefined,
    campaignId: input.contentType === "campaign" ? input.contentId : undefined,
    campaignSlug:
      input.contentType === "campaign" ? input.contentSlug : undefined,
    ownerUserId: input.ownerUserId,
    requestScope: input.requestScope ?? "main",
    changedFields,
    proposedFields,
    currentSnapshot: safeJson(input.currentSnapshot),
    diff: changedFields.map((field) => ({
      field,
      before: input.currentSnapshot?.[field] ?? null,
      after: proposedFields[field] ?? null,
      risk: highRisk.has(field) ? "high" : "medium",
    })),
    publicImpact: "پس از تأیید ادمین روی نسخه عمومی اعمال می‌شود.",
    riskLevel,
    priority: riskLevel === "high" ? "important" : "normal",
    createdAt: now,
    updatedAt: now,
  };

  const pending = input.dedupePending === false
    ? null
    : await prisma.adminRecord.findFirst({
        where: {
          entity: "productEditRequests",
          status: { in: ["submitted", "in_review"] },
          AND: [
            { data: { path: ["contentType"], equals: input.contentType } },
            { data: { path: ["contentSlug"], equals: input.contentSlug } },
            { data: { path: ["ownerUserId"], equals: input.ownerUserId } },
            { data: { path: ["requestScope"], equals: input.requestScope ?? "main" } },
          ],
        },
        orderBy: { updatedAt: "desc" },
      });

  if (pending) {
    await prisma.adminRecord.update({
      where: { id: pending.id },
      data: {
        status: "submitted",
        riskLevel,
        data: {
          ...requestData,
          id: pending.recordId,
          createdAt:
            ((pending.data ?? {}) as Record<string, unknown>).createdAt ?? now,
        } as Prisma.InputJsonValue,
      },
    });
    return { requestId: pending.recordId, riskLevel };
  }

  await prisma.adminRecord.create({
    data: {
      entity: "productEditRequests",
      recordId: requestId,
      status: "submitted",
      riskLevel,
      data: requestData as Prisma.InputJsonValue,
    },
  });
  return { requestId, riskLevel };
}
