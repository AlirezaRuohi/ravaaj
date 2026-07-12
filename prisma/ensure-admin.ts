/**
 * Production-safe admin bootstrap.
 *
 * This is intentionally NOT the full demo seed. It only guarantees that one
 * active super-admin account exists/updates from ADMIN_SEED_EMAIL and
 * ADMIN_SEED_PASSWORD, without deleting or recreating any production data.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is required to bootstrap the production admin user.`);
  }
  return value;
}

async function main() {
  const email = requiredEnv("ADMIN_SEED_EMAIL").toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password) {
    throw new Error("ADMIN_SEED_PASSWORD is required to bootstrap the production admin user.");
  }

  const name = process.env.ADMIN_SEED_NAME?.trim() || "سوپر ادمین";
  const existing = await prisma.adminUser.findUnique({ where: { email } });
  if (!existing) {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.create({
      data: { email, passwordHash, name, role: "super_admin", permissions: ["*"], status: "active" },
    });
    console.log(`✓ production admin created: ${email}`);
    return;
  }

  // انتشار عادی نباید رمز، نقش یا وضعیت مدیری را که قبلاً ساخته شده بازنشانی کند.
  // چرخش اضطراری رمز فقط با فلگ صریح و موقت انجام می‌شود.
  if (process.env.ADMIN_ROTATE_PASSWORD === "true") {
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.adminUser.update({ where: { id: existing.id }, data: { passwordHash } });
    console.log(`✓ production admin password rotated: ${email}`);
    return;
  }

  console.log(`✓ production admin already exists: ${email}`);
}

main()
  .catch((error) => {
    console.error("Failed to ensure production admin user:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
