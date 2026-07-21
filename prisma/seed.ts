/**
 * Seed — ports the existing static demo data into PostgreSQL.
 *
 * Sources:
 *  - lib/ravaj-products.ts  → public products (rich ProductDetail kept in metadata)
 *  - lib/ravaj-needs.ts     → public needs ("کاش یکی می‌ساخت")
 *  - app/api/admin/_mock/ravaj-template-db.ts → admin operational entities
 *
 * Core entities (users/creators/products/needs/campaigns/payments) become real
 * normalized rows. The admin long-tail is stored generically in `admin_records`.
 * Ideas are merged into needs (ideas == needs).
 */
import "dotenv/config";
import { PrismaClient, type ReviewStatus, type RiskLevel, type PaymentStatus, type PaymentMethod, type PaymentPurpose, type UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

import { testProducts } from "@/lib/ravaj-products";
import { ravajNeeds } from "@/lib/ravaj-needs";
import { ravajTemplateDb } from "@/app/api/admin/_mock/ravaj-template-db";
import { creditWallet } from "@/lib/wallet/service";

const prisma = new PrismaClient();

function assertDestructiveSeedIsAllowed() {
  const productionRuntime =
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production";
  if (productionRuntime) {
    throw new Error("Seed نمونه در Production غیرفعال است؛ این دستور تمام داده‌های اصلی را پاک می‌کند.");
  }

  const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
  let localDatabase = false;
  try {
    const hostname = new URL(databaseUrl).hostname.toLowerCase();
    localDatabase = ["localhost", "127.0.0.1", "::1"].includes(hostname);
  } catch {
    localDatabase = false;
  }
  if (!localDatabase && process.env.ALLOW_DESTRUCTIVE_SEED !== "I_UNDERSTAND_THIS_WIPES_DATA") {
    throw new Error(
      "Seed روی دیتابیس غیرمحلی نیازمند ALLOW_DESTRUCTIVE_SEED=I_UNDERSTAND_THIS_WIPES_DATA است.",
    );
  }
}

// ─── helpers ─────────────────────────────────────────────────────────────────

const REVIEW_STATUSES = ["draft", "pending_review", "needs_edit", "approved", "published", "paused", "rejected", "removed"];
const RISK_LEVELS = ["low", "medium", "high", "critical"];

function reviewStatus(value: unknown, fallback = "pending_review"): ReviewStatus {
  const v = String(value ?? "");
  return (REVIEW_STATUSES.includes(v) ? v : fallback) as ReviewStatus;
}
function riskLevel(value: unknown): RiskLevel {
  const v = String(value ?? "low");
  return (RISK_LEVELS.includes(v) ? v : "low") as RiskLevel;
}
function parseCount(value: unknown): number {
  const n = Number(String(value ?? "0").replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
function slugify(value: string): string {
  return value.toString().trim().toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || `n-${Math.random().toString(36).slice(2, 8)}`;
}

// Core entities that get real tables; everything else in the template DB is
// stored generically in `admin_records`.
const CORE_ENTITIES = new Set(["users", "creators", "products", "needs", "ideas", "campaigns", "payments", "auditLogs", "newsletter", "communicationDeliveries", "launchReminders", "contactMessages"]);

async function wipe() {
  await prisma.$transaction(async (tx) => {
    // Wallet ledger rows are append-only in normal runtime. Destructive demo
    // seeding is the one explicit maintenance path allowed to clear them.
    await tx.$executeRawUnsafe("SET LOCAL app.wallet_ledger_maintenance = 'on'");

    await tx.adminAuditLog.deleteMany();
    await tx.adminRecord.deleteMany();
    await tx.communicationDelivery.deleteMany();
    await tx.newsletterSubscriber.deleteMany();
    await tx.launchReminder.deleteMany();
    await tx.contactMessage.deleteMany();
    await tx.campaignStopRequest.deleteMany();
    await tx.campaignSettlement.deleteMany();
    await tx.campaignOrder.deleteMany();
    await tx.campaignReward.deleteMany();
    await tx.campaignRoadmapItem.deleteMany();
    await tx.campaignFaq.deleteMany();
    await tx.campaignMedia.deleteMany();
    await tx.discussionReport.deleteMany();

    // Delete payment/wallet children explicitly. WalletTransaction keeps a
    // restrictive user relation and therefore must be removed before users.
    await tx.paymentGatewayEvent.deleteMany();
    await tx.walletReservation.deleteMany();
    await tx.paymentAllocation.deleteMany();
    await tx.walletTransaction.deleteMany();
    await tx.payment.deleteMany();

    await tx.reaction.deleteMany();
    await tx.discussionReply.deleteMany();
    await tx.discussion.deleteMany();
    await tx.product.deleteMany();
    await tx.creator.deleteMany();
    await tx.need.deleteMany();
    await tx.campaign.deleteMany();
    await tx.walletAccount.deleteMany();
    await tx.user.deleteMany();
    await tx.adminUser.deleteMany();
  });
}

async function seedAdmins() {
  const password = process.env.ADMIN_SEED_PASSWORD ?? "Admin@12345";
  const passwordHash = await bcrypt.hash(password, 10);
  const seedEmail = process.env.ADMIN_SEED_EMAIL ?? "admin@ravaj.local";

  await prisma.adminUser.create({
    data: { email: seedEmail, passwordHash, name: "سوپر ادمین", role: "super_admin", permissions: ["*"], status: "active" },
  });

  // The template admins become real, login-able accounts (same seed password).
  for (const a of ravajTemplateDb.admins) {
    if (a.email === seedEmail) continue;
    await prisma.adminUser.create({
      data: { email: a.email, passwordHash, name: a.name, role: a.role, permissions: a.permissions, status: a.status ?? "active" },
    });
  }
  console.log(`✓ admins: ${ravajTemplateDb.admins.length + 1}`);
}

// returns map businessUserId -> db user id
async function seedUsers() {
  const map = new Map<string, string>();
  const roleFor = (userRole: string): UserRole => (userRole?.includes("کمپین") ? "both" : "explorer");

  for (const u of ravajTemplateDb.users) {
    const created = await prisma.user.create({
      data: {
        phone: u.phone,
        name: u.name,
        username: null,
        role: roleFor(u.userRole),
        profileCompleted: true,
        city: u.city,
      },
    });
    const seedBonus = Math.max(0, Math.trunc(u.credit ?? 0));
    if (seedBonus > 0) {
      await prisma.$transaction((tx) =>
        creditWallet(tx, {
          userId: created.id,
          bucket: "bonus",
          amount: seedBonus,
          type: "seed_bonus",
          idempotencyKey: `seed-bonus:${created.id}`,
          description: "اعتبار هدیه دادهٔ نمونه",
          metadata: { source: "destructive_demo_seed" },
        }),
      );
    }
    map.set(u.id, created.id);
  }
  console.log(`✓ users: ${map.size}`);
  return map;
}

// returns map businessCreatorId -> { creatorId, userId }
async function seedCreators() {
  const map = new Map<string, { creatorId: string; userId: string }>();
  let i = 0;
  for (const c of ravajTemplateDb.creators) {
    i += 1;
    // each creator needs an owning user (maker)
    const user = await prisma.user.create({
      data: {
        phone: `0990000${String(1000 + i).slice(-4)}`,
        name: c.name,
        role: "maker",
        profileCompleted: true,
      },
    });
    const creator = await prisma.creator.create({
      data: {
        userId: user.id,
        brandName: c.brandName ?? c.name,
        trustLevel: c.trustLevel ?? "normal",
        status: c.status ?? "pending_review",
        verification: c.verificationStatus ?? "unverified",
        riskLevel: riskLevel(c.riskLevel),
        metadata: c as object,
      },
    });
    map.set(c.id, { creatorId: creator.id, userId: user.id });
  }
  console.log(`✓ creators: ${map.size}`);
  return map;
}

async function seedProducts(creatorMap: Map<string, { creatorId: string; userId: string }>) {
  let count = 0;
  const creatorUserIds = [...creatorMap.values()].map((v) => v.userId);
  for (const p of testProducts) {
    const ownerUserId = creatorUserIds[count % Math.max(1, creatorUserIds.length)] ?? null;
    await prisma.product.create({
      data: {
        slug: p.slug,
        title: p.name,
        tagline: p.tagline,
        description: p.description,
        category: p.category,
        kind: p.kind,
        stage: p.status,
        status: "published",
        website: p.officialUrl || null,
        demoUrl: p.demoUrl || null,
        coverImage: p.gallery?.[0]?.src ?? null,
        gallery: (p.gallery ?? []) as object,
        tags: (p.badges ?? []) as object,
        viewCount: parseCount(p.stats?.supporters),
        reactionCount: parseCount(p.stats?.discussions),
        saveCount: parseCount(p.stats?.followers),
        creatorId: ownerUserId,
        creatorName: p.creator?.name ?? null,
        metadata: p as object,
        publishedAt: new Date(),
      },
    });
    count += 1;
  }
  console.log(`✓ products: ${count}`);
}

const NEED_CATEGORY_MAP: Record<string, string> = {
  travel: "اپلیکیشن", city: "وب‌سایت", key: "محصول فیزیکی", shop: "وب‌سایت", invoice: "ابزار دیجیتال", wallet: "اپلیکیشن",
};

async function seedNeeds(userMap: Map<string, string>) {
  let count = 0;

  // public needs (visible / published)
  for (const n of ravajNeeds) {
    await prisma.need.create({
      data: {
        slug: n.slug,
        title: n.title,
        description: n.description,
        category: n.category ?? NEED_CATEGORY_MAP[n.imageTone] ?? null,
        status: "published",
        wantsCount: n.supportCount ?? 0,
        testersCount: n.readyCount ?? 0,
        followerCount: Math.round((n.supportCount ?? 0) / 3),
        metadata: n as object,
        publishedAt: new Date(n.createdAt ?? Date.now()),
      },
    });
    count += 1;
  }

  // admin demo needs (kept off the public published listing)
  for (const n of ravajTemplateDb.needs) {
    await prisma.need.create({
      data: {
        slug: slugify(`${n.title}-${n.id}`),
        title: n.title,
        description: n.summary ?? n.title,
        category: n.category ?? null,
        status: reviewStatus(n.status, "pending_review"),
        riskLevel: riskLevel(n.riskLevel),
        authorUserId: userMap.get(n.authorUserId) ?? null,
        wantsCount: n.signals?.want ?? 0,
        testersCount: n.signals?.tester ?? 0,
        willingToPayCount: n.signals?.payIntent ?? 0,
        followerCount: n.signals?.follow ?? 0,
        metadata: n as object,
      },
    });
    count += 1;
  }

  // ideas merged into needs (ideas == needs)
  for (const idea of ravajTemplateDb.ideas) {
    await prisma.need.create({
      data: {
        slug: slugify(`${idea.title}-${idea.id}`),
        title: idea.title,
        description: idea.problem ?? idea.title,
        status: reviewStatus(idea.status, "pending_review"),
        riskLevel: riskLevel(idea.riskLevel),
        stage: idea.stage ?? null,
        problem: idea.problem ?? null,
        solution: idea.solution ?? null,
        readinessScore: idea.readinessScore ?? null,
        metadata: { ...idea, _mergedFrom: "idea" } as object,
      },
    });
    count += 1;
  }

  console.log(`✓ needs (incl. merged ideas): ${count}`);
}

async function seedCampaigns(creatorMap: Map<string, { creatorId: string; userId: string }>) {
  let count = 0;
  for (const c of ravajTemplateDb.campaigns) {
    const owner = creatorMap.get(c.creatorId);
    await prisma.campaign.create({
      data: {
        slug: slugify(`${c.title}-${c.id}`),
        title: c.title,
        summary: c.refundPolicy ?? null,
        description: c.title,
        status: reviewStatus(c.status, "pending_review"),
        riskLevel: riskLevel(c.riskLevel),
        creatorId: owner?.userId ?? null,
        targetAmount: c.targetAmount ?? null,
        currentAmount: c.currentAmount ?? 0,
        supporterCount: c.supporterCount ?? 0,
        feePercent: c.feePercent ?? 0,
        lifecycleStatus: c.paymentActive ? "active" : "paused",
        paymentEnabled: Boolean(c.paymentActive),
        startAt: new Date(),
        endAt: new Date(Date.now() + 30 * 86_400_000),
        publishedAt: new Date(),
        refundPolicy: c.refundPolicy ?? null,
        metadata: c as object,
      },
    });
    count += 1;
  }
  console.log(`✓ campaigns: ${count}`);
}

function paymentStatus(value: unknown): PaymentStatus {
  const v = String(value ?? "");
  if (["created", "pending_gateway", "success", "failed", "refunded"].includes(v)) return v as PaymentStatus;
  return "failed"; // disputed / unknown
}
function paymentMethod(value: unknown): PaymentMethod {
  const v = String(value ?? "");
  if (v === "card_to_card" || v === "bank_transfer") return "manual_card_to_card";
  if (v === "gateway") return "gateway";
  return "mock_gateway";
}

async function seedPayments(userMap: Map<string, string>) {
  let count = 0;
  for (const p of ravajTemplateDb.payments) {
    const campaign = p.campaignId
      ? await prisma.campaign.findFirst({ where: { metadata: { path: ["id"], equals: p.campaignId } }, select: { id: true } })
      : null;
    const need = !campaign && p.needId
      ? await prisma.need.findFirst({ where: { metadata: { path: ["id"], equals: p.needId } }, select: { id: true } })
      : null;
    if (!campaign && !need) {
      console.warn(`Skipping seed payment ${p.id}: payable target was not found.`);
      continue;
    }
    await prisma.payment.create({
      data: {
        orderCode: p.id,
        title: p.title,
        amount: p.amount,
        status: paymentStatus(p.status),
        method: paymentMethod(p.method),
        purpose: (campaign ? "campaign_support" : "need_support") as PaymentPurpose,
        mock: false,
        gatewayRef: p.gatewayRef ?? null,
        userId: userMap.get(p.userId) ?? null,
        campaignId: campaign?.id ?? null,
        needId: need?.id ?? null,
        metadata: p as object,
        verifiedAt: p.status === "success" ? new Date() : null,
        failedAt: p.status === "failed" ? new Date() : null,
      },
    });
    count += 1;
  }
  console.log(`✓ payments: ${count}`);
}

async function seedAdminRecords() {
  let count = 0;
  const db = ravajTemplateDb as unknown as Record<string, Array<Record<string, unknown>>>;
  for (const [entity, rows] of Object.entries(db)) {
    if (CORE_ENTITIES.has(entity) || !Array.isArray(rows)) continue;
    for (const row of rows) {
      const recordId = String(row.id ?? row.role ?? row.key ?? row.title ?? `${entity}-${count}`);
      await prisma.adminRecord.create({
        data: {
          entity,
          recordId,
          data: row as object,
          status: row.status ? String(row.status) : null,
          riskLevel: row.riskLevel ? String(row.riskLevel) : null,
        },
      });
      count += 1;
    }
  }
  console.log(`✓ admin_records (long-tail entities): ${count}`);
}

async function seedAuditLogs() {
  const logs = (ravajTemplateDb as unknown as { auditLogs?: Array<Record<string, unknown>> }).auditLogs ?? [];
  let count = 0;
  for (const log of logs) {
    await prisma.adminAuditLog.create({
      data: {
        actorEmail: String(log.actorAdminId ?? "system"),
        actionType: String(log.actionType ?? "seed"),
        targetEntity: String(log.targetType ?? "unknown"),
        targetId: String(log.targetId ?? "—"),
        beforeValue: log.beforeValue ? { raw: log.beforeValue } : undefined,
        afterValue: log.afterValue ? { raw: log.afterValue } : undefined,
        reason: log.reason ? String(log.reason) : null,
        hash: log.hash ? String(log.hash) : null,
        previousHash: log.previousHash ? String(log.previousHash) : null,
      },
    });
    count += 1;
  }
  console.log(`✓ admin_audit_logs: ${count}`);
}

async function main() {
  assertDestructiveSeedIsAllowed();
  console.log("→ seeding ravaj…");
  await wipe();
  await seedAdmins();
  const userMap = await seedUsers();
  const creatorMap = await seedCreators();
  await seedProducts(creatorMap);
  await seedNeeds(userMap);
  await seedCampaigns(creatorMap);
  await seedPayments(userMap);
  await seedAuditLogs();
  await seedAdminRecords();
  console.log("✓ seed complete");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
