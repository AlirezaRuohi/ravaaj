import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, before, beforeEach, test } from "node:test";
import type { PrismaClient } from "@prisma/client";
import type * as Feedback from "@/lib/revenue/plus-v2-feedback";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "1";
let prisma: PrismaClient;
let feedback: typeof Feedback;
let workspaceId: string;
let productId: string;
let ownerId: string;
let readerId: string;
let financeId: string;
let visitorIds: string[];
let subscriptionId: string;
const previousFlag = process.env.RAWAG_PLUS_V2_FEATURES_ENABLED;

before(async () => {
  if (!enabled) return;
  // This suite creates and removes fixtures. Refuse a remote/live database.
  const url = new URL(process.env.DATABASE_URL ?? "");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "Use an isolated local PostgreSQL database");
  ({ prisma } = await import("@/lib/db/prisma"));
  feedback = await import("@/lib/revenue/plus-v2-feedback");
  process.env.RAWAG_PLUS_V2_FEATURES_ENABLED = "true";
});

beforeEach(async () => {
  if (!enabled) return;
  const prefix = `v2-feedback-${randomUUID()}`;
  workspaceId = `${prefix}-workspace`;
  productId = `${prefix}-product`;
  ownerId = `${prefix}-owner`;
  readerId = `${prefix}-reader`;
  financeId = `${prefix}-finance`;
  visitorIds = Array.from({ length: 8 }, (_, index) => `${prefix}-visitor-${index}`);
  await prisma.user.createMany({ data: [ownerId, readerId, financeId, ...visitorIds].map((id) => ({ id, name: "Feedback test", status: "active" })) });
  await prisma.workspace.create({ data: {
    id: workspaceId, slug: workspaceId, type: "personal", displayName: "Feedback test", createdByUserId: ownerId,
    members: { create: [
      { userId: ownerId, role: "owner" }, { userId: readerId, role: "content" }, { userId: financeId, role: "finance" },
    ] },
  } });
  await prisma.product.create({ data: { id: productId, slug: productId, title: "Feedback test", status: "published", ownerWorkspaceId: workspaceId } });
  const now = Date.now();
  const subscription = await prisma.plusV2Subscription.create({ data: {
    ownerUserId: ownerId, workspaceId, planKey: "growth", status: "active", billingCycle: "monthly",
    currentPeriodStart: new Date(now - 86_400_000), currentPeriodEnd: new Date(now + 86_400_000), accessSource: "test",
  } });
  subscriptionId = subscription.id;
});

afterEach(async () => {
  if (!enabled || !prisma || !workspaceId) return;
  await prisma.plusV2Subscription.deleteMany({ where: { id: subscriptionId } });
  await prisma.need.deleteMany({ where: { id: `${productId}-need` } });
  await prisma.campaign.deleteMany({ where: { id: `${productId}-campaign` } });
  await prisma.product.deleteMany({ where: { id: productId } });
  await prisma.analyticsEvent.deleteMany({ where: { workspaceId } });
  await prisma.workspace.deleteMany({ where: { id: workspaceId } });
  await prisma.user.deleteMany({ where: { id: { in: [ownerId, readerId, financeId, ...visitorIds] } } });
});

after(async () => {
  if (previousFlag === undefined) delete process.env.RAWAG_PLUS_V2_FEATURES_ENABLED;
  else process.env.RAWAG_PLUS_V2_FEATURES_ENABLED = previousFlag;
  if (enabled && prisma) await prisma.$disconnect();
});

function managerInput() {
  return { userId: ownerId, workspaceId, targetType: "product" as const, targetId: productId };
}
function configure(choices = ["نیاز دارم", "دمو می‌خواهم"]) {
  return feedback.managePlusV2Feedback({ ...managerInput(), choices, active: true, textEnabled: true });
}
function hasCode(code: string) {
  return (error: unknown) => error instanceof feedback.PlusV2FeedbackError && error.code === code;
}

// These run through the production service and actual PostgreSQL transactions.
test("one through four choices persist; database rejects empty and oversized configurations", { skip: !enabled }, async () => {
  const choices = ["نیاز دارم", "دمو می‌خواهم", "قیمت مناسب", "اطلاعات بیشتر"];
  for (let count = 1; count <= 4; count += 1) {
    const config = await configure(choices.slice(0, count));
    assert.deepEqual((await feedback.getPublicPlusV2Feedback("product", productId))?.choices, choices.slice(0, count));
    await assert.rejects(prisma.plusV2FeedbackConfig.update({ where: { id: config.id }, data: { choices: [] } }), (error: unknown) => error instanceof Error && error.message.includes("plus_v2_feedback_choices_check"));
    await assert.rejects(prisma.plusV2FeedbackConfig.update({ where: { id: config.id }, data: { choices: [...choices, "گزینه پنجم"] } }), (error: unknown) => error instanceof Error && error.message.includes("plus_v2_feedback_choices_check"));
  }
});

test("eight simultaneous visitors persist without lost responses", { skip: !enabled }, async () => {
  const config = await configure();
  const results = await Promise.all(visitorIds.map((userId, index) => feedback.submitPlusV2Feedback({
    userId, targetType: "product", targetId: productId, choiceIndex: index % 2, message: `response ${index}`,
  })));
  assert.equal(results.length, 8);
  assert.equal(new Set(results.map((result) => result.id)).size, 8);
  assert.equal(await prisma.plusV2FeedbackEntry.count({ where: { configId: config.id } }), 8);
});

test("eight concurrent updates from one account retain exactly one response", { skip: !enabled }, async () => {
  const config = await configure();
  const results = await Promise.all(visitorIds.map((_, index) => feedback.submitPlusV2Feedback({
    userId: visitorIds[0], targetType: "product", targetId: productId, choiceIndex: index % 2, message: `revision ${index}`,
  })));
  assert.equal(new Set(results.map((result) => result.id)).size, 1);
  assert.equal(await prisma.plusV2FeedbackEntry.count({ where: { configId: config.id } }), 1);
});

test("unconfigured choices cannot create a row; text-only responses remain private", { skip: !enabled }, async () => {
  const config = await configure(["نیاز دارم"]);
  await assert.rejects(feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType: "product", targetId: productId, choiceIndex: 1 }), hasCode("INVALID_CHOICE"));
  assert.equal(await prisma.plusV2FeedbackEntry.count({ where: { configId: config.id } }), 0);
  await feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType: "product", targetId: productId, message: "توضیح خصوصی" });
  const publicForm = await feedback.getPublicPlusV2Feedback("product", productId);
  assert.deepEqual(Object.keys(publicForm!).sort(), ["choices", "id", "textEnabled"]);
  const report = await feedback.listPlusV2FeedbackReport(managerInput());
  assert.equal(report[0].message, "توضیح خصوصی");
  assert.deepEqual(Object.keys(report[0]).sort(), ["choiceIndex", "choiceLabel", "createdAt", "message"]);
});

test("finance, outsiders and removed content members cannot manage or export responses", { skip: !enabled }, async () => {
  await configure();
  await prisma.workspaceMember.update({ where: { workspaceId_userId: { workspaceId, userId: readerId } }, data: { status: "removed" } });
  for (const userId of [financeId, visitorIds[0], readerId]) {
    await assert.rejects(feedback.managePlusV2Feedback({ ...managerInput(), userId, choices: ["مفید بود"], active: true, textEnabled: true }), hasCode("FORBIDDEN"));
    await assert.rejects(feedback.listPlusV2FeedbackReport({ ...managerInput(), userId }), hasCode("FORBIDDEN"));
  }
});

test("expired subscription blocks new feedback but retains responses and owner access to configuration", { skip: !enabled }, async () => {
  const config = await configure();
  await feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType: "product", targetId: productId, choiceIndex: 0 });
  await prisma.plusV2Subscription.update({ where: { id: subscriptionId }, data: { currentPeriodEnd: new Date(Date.now() - 1000) } });
  await assert.rejects(feedback.submitPlusV2Feedback({ userId: visitorIds[1], targetType: "product", targetId: productId, choiceIndex: 0 }), hasCode("V2_FEEDBACK_UNAVAILABLE"));
  assert.equal(await prisma.plusV2FeedbackEntry.count({ where: { configId: config.id } }), 1);
  assert.equal((await feedback.getManagedPlusV2Feedback(managerInput()))?.responseCount, 1);
  await feedback.managePlusV2Feedback({ ...managerInput(), choices: ["نیاز دارم", "دمو می‌خواهم"], active: false, textEnabled: true });
  assert.equal(await feedback.getPublicPlusV2Feedback("product", productId), null);
});

test("responses freeze choice meanings and invalid target ownership fails closed", { skip: !enabled }, async () => {
  await configure();
  await feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType: "product", targetId: productId, choiceIndex: 0 });
  await assert.rejects(configure(["معنی دیگر"]), hasCode("CHOICES_LOCKED"));
  await prisma.product.update({ where: { id: productId }, data: { ownerWorkspaceId: null } });
  await assert.rejects(feedback.submitPlusV2Feedback({ userId: visitorIds[1], targetType: "product", targetId: productId, choiceIndex: 0 }), hasCode("TARGET_UNAVAILABLE"));
});

test("unpublished content and disabled feature flag cannot collect responses", { skip: !enabled }, async () => {
  await configure();
  await prisma.product.update({ where: { id: productId }, data: { status: "pending_review" } });
  await assert.rejects(feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType: "product", targetId: productId, choiceIndex: 0 }), hasCode("TARGET_UNAVAILABLE"));
  process.env.RAWAG_PLUS_V2_FEATURES_ENABLED = "false";
  try {
    await assert.rejects(configure(), hasCode("FEATURE_DISABLED"));
    assert.equal(await feedback.getPublicPlusV2Feedback("product", productId), null);
  } finally { process.env.RAWAG_PLUS_V2_FEATURES_ENABLED = "true"; }
});


test("simultaneous managers create one form and preserve each audit record", { skip: !enabled }, async () => {
  const configs = await Promise.all(Array.from({ length: 4 }, () => configure()));
  assert.equal(new Set(configs.map((config) => config.id)).size, 1);
  assert.equal(await prisma.plusV2FeedbackConfig.count({ where: { workspaceId } }), 1);
  assert.equal(await prisma.analyticsEvent.count({ where: { workspaceId, eventType: "PLUS_V2_FEEDBACK_CONFIG" } }), 4);
});

test("content members configure published needs and campaigns and read their saved responses", { skip: !enabled }, async () => {
  await prisma.need.create({ data: { id: `${productId}-need`, slug: `${productId}-need`, title: "Need test", description: "Test", status: "published", ownerWorkspaceId: workspaceId } });
  await prisma.campaign.create({ data: { id: `${productId}-campaign`, slug: `${productId}-campaign`, title: "Campaign test", status: "published", ownerWorkspaceId: workspaceId } });
  for (const targetType of ["need", "campaign"] as const) {
    const targetId = `${productId}-${targetType}`;
    const manager = { userId: readerId, workspaceId, targetType, targetId };
    await feedback.managePlusV2Feedback({ ...manager, choices: ["نیاز دارم"], active: true, textEnabled: false });
    await feedback.submitPlusV2Feedback({ userId: visitorIds[0], targetType, targetId, choiceIndex: 0 });
    const report = await feedback.listPlusV2FeedbackReport(manager);
    assert.equal(report.length, 1);
    assert.equal(report[0].choiceLabel, "نیاز دارم");
  }
});
