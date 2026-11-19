import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { creditWallet } from "@/lib/wallet/service";
assert.ok(process.env.DATABASE_URL);
const database = new URL(process.env.DATABASE_URL);
assert.equal(database.hostname, "127.0.0.1");
assert.equal(database.pathname, "/ravaaj_dashboard_qa");

const db = new PrismaClient();
async function seed() {
  try {
    for (const [label, userId] of [["Alpha", "ravaajqaalpha"], ["Bravo", "ravaajqabravo"]]) {
      const ownerWorkspaceId = userId + "personal";
      const need = await db.need.create({ data: {
        slug: userId + "-qa-need", title: label + " QA need", description: "Dashboard regression fixture",
        authorUserId: userId, ownerWorkspaceId, createdByUserId: userId, status: "published", publishedAt: new Date(),
      } });
      await db.need.create({ data: {
        slug: userId + "-qa-draft-need", title: label + " QA draft need", description: "Dashboard hardening draft item fixture",
        authorUserId: userId, ownerWorkspaceId, createdByUserId: userId, status: "draft",
      } });
      await db.campaign.create({ data: {
        slug: userId + "-qa-campaign", title: label + " QA campaign", summary: "Dashboard regression fixture",
        ownerWorkspaceId, creatorId: userId, createdByUserId: userId, status: "draft", lifecycleStatus: "draft",
      } });
      const billingWorkspace = "ws_personal_" + userId;
      await db.workspace.upsert({ where: { id: billingWorkspace }, update: {}, create: {
        id: billingWorkspace, type: "personal", slug: "billing-" + userId, displayName: label + " billing",
        createdByUserId: userId, members: { create: { userId, role: "owner" } },
      } });
      await db.$transaction(tx => creditWallet(tx, {
        userId, bucket: "cash", amount: 250_000, type: "topup",
        idempotencyKey: `dashboard-qa:${userId}`, description: "Local QA seed balance",
      }));
      await db.product.create({ data: {
        slug: userId + "-qa-draft-product", title: label + " QA draft product", description: "Dashboard hardening draft item fixture",
        ownerWorkspaceId, creatorId: userId, createdByUserId: userId, status: "draft",
      } });
      await db.supportTicket.create({ data: {
        id: userId + "-qa-ticket", userId, subject: label + " fixture ticket", message: "Fixture initial message",
        messages: { create: { sender: "user", body: "Fixture initial message" } },
      } });
      await db.payment.create({ data: {
        userId, billingWorkspaceId: ownerWorkspaceId, needId: need.id, orderCode: "RVJ-PAY-HARDENING-" + label.toUpperCase(),
        title: label + " QA card receipt", amount: 100_000, method: "manual_card_to_card", purpose: "need_support",
        status: "success", mock: false, verifiedAt: new Date(),
        cardTransferTopup: { create: {
          userId, amount: 100_000, cardNumber: "0000000000000000", cardholderName: "Fixture", status: "approved",
          expiresAt: new Date(Date.now() + 3600_000),
        } },
      } });
      await db.payment.createMany({ data: (["created", "failed", "refunded"] as const).map(status => ({
        userId, billingWorkspaceId: ownerWorkspaceId, needId: need.id, orderCode: "RVJ-PAY-" + label.toUpperCase() + "-" + status.toUpperCase(),
        title: label + " QA " + status + " receipt", amount: 20_000, status,
      })) });
    }
    const creatorId = "ravaajqabravo";
    const ownerWorkspaceId = creatorId + "personal";
    await db.payoutAccount.create({ data: {
      workspaceId: ownerWorkspaceId, holderName: "Fixture merchant", iban: "IR000000000000000000000000",
      status: "verified", isDefault: true, verifiedAt: new Date(),
    } });
    await db.campaign.create({ data: {
      slug: "hardening-wallet-campaign", title: "Wallet QA campaign", description: "Local wallet-only QA checkout target.",
      ownerWorkspaceId, creatorId, createdByUserId: creatorId, status: "published",
      lifecycleStatus: "active", paymentEnabled: true, endAt: new Date(Date.now() + 86_400_000),
      targetAmount: 5_000_000, publishedAt: new Date(),
      metadata: { allowOpenSupport: true, openSupportMinAmount: 50_000 },
    } });
  } finally {
    await db.$disconnect();
  }
}

seed().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
